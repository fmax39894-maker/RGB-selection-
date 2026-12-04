'use strict';
const express = require('express');
const cheerio = require('cheerio');
const dns = require('node:dns').promises;
const net = require('node:net');
const path = require('node:path');

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const MAX_HTML = 6 * 1024 * 1024;
const MAX_URLS = 10;
const VIDEO_EXT = /\.(?:mp4|webm|mov|m4v|ogv|ogg)(?:$|[?#])/i;
const VIDEO_HINT = /(?:videoplayback|video|manifest|\.m3u8|\.mpd)/i;
const rate = new Map();

app.disable('x-powered-by');
app.use(express.json({ limit: '6mb' }));
app.use(express.static(path.join(__dirname, 'public'), { maxAge: '1h' }));
app.use((req, res, next) => {
  const now = Date.now(); const key = req.ip || req.socket.remoteAddress || 'unknown';
  const entry = rate.get(key) || { start: now, count: 0 };
  if (now - entry.start > 60_000) { entry.start = now; entry.count = 0; }
  entry.count++; rate.set(key, entry);
  if (entry.count > 30 && req.path.startsWith('/api/')) return res.status(429).json({ error: 'Too many scans. Please wait a minute and try again.' });
  next();
});

function isPrivateAddress(ip) {
  if (net.isIPv4(ip)) {
    const [a,b] = ip.split('.').map(Number);
    return a === 0 || a === 10 || a === 127 || a >= 224 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127);
  }
  if (net.isIPv6(ip)) {
    const x = ip.toLowerCase();
    return x === '::' || x === '::1' || x.startsWith('fc') || x.startsWith('fd') || x.startsWith('fe80:') || x.startsWith('ff') || x.startsWith('::ffff:127.') || x.startsWith('::ffff:10.') || x.startsWith('::ffff:192.168.');
  }
  return true;
}
async function validatePublicUrl(raw) {
  let u;
  try { u = new URL(raw); } catch { throw new Error('Enter a complete, valid webpage URL, including https://'); }
  if (!['http:', 'https:'].includes(u.protocol)) throw new Error('Only public HTTP and HTTPS webpages are supported.');
  if (u.username || u.password) throw new Error('URLs containing embedded login credentials are not allowed.');
  const host = u.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (!host || host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal')) throw new Error('Private or local network addresses are not supported.');
  if (net.isIP(host)) { if (isPrivateAddress(host)) throw new Error('Private network addresses are not supported.'); }
  else {
    let records;
    try { records = await dns.lookup(host, { all: true, verbatim: true }); } catch { throw new Error('The website domain could not be reached or resolved.'); }
    if (!records.length || records.some(r => isPrivateAddress(r.address))) throw new Error('This website does not resolve exclusively to public addresses.');
  }
  return u;
}
async function readLimited(response) {
  const reader = response.body?.getReader();
  if (!reader) return '';
  const chunks = []; let size = 0;
  while (true) {
    const { done, value } = await reader.read(); if (done) break;
    size += value.byteLength;
    if (size > MAX_HTML) { await reader.cancel(); throw new Error('The webpage is larger than the 6 MB scan limit.'); }
    chunks.push(Buffer.from(value));
  }
  return Buffer.concat(chunks).toString('utf8');
}
async function fetchPublicPage(raw) {
  let current = raw;
  for (let hop = 0; hop <= 5; hop++) {
    await validatePublicUrl(current);
    let response;
    try {
      response = await fetch(current, {
        redirect: 'manual', signal: AbortSignal.timeout(18_000),
        headers: { 'user-agent': 'Mozilla/5.0 (compatible; LinkFinderPublic/2.0)', 'accept': 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.5' }
      });
    } catch (e) { if (e.name === 'TimeoutError') throw new Error('The website took too long to respond.'); throw new Error('Could not connect to this website. It may block automated requests.'); }
    if ([301,302,303,307,308].includes(response.status)) {
      const loc = response.headers.get('location');
      if (!loc) throw new Error('The website returned an incomplete redirect.');
      current = new URL(loc, current).href; continue;
    }
    if (!response.ok) {
      if (response.status === 403) throw new Error('HTTP 403: This website is blocking requests from the LINKFINDER server. The page may still open in your browser. This is a website-side restriction, not an extractor-format error. Try another public page, or use the Page Source fallback if the site makes its HTML available.');
      if (response.status === 429) throw new Error('HTTP 429: This website is rate-limiting automated requests. Wait before trying again.');
      throw new Error(`The website responded with HTTP ${response.status}.`);
    }
    const type = (response.headers.get('content-type') || '').toLowerCase();
    if (!type.includes('text/html') && !type.includes('application/xhtml+xml')) throw new Error('This is not an HTML webpage. Paste the page URL, not a media-file URL.');
    return { html: await readLimited(response), finalUrl: current, contentType: type };
  }
  throw new Error('The webpage redirected too many times.');
}
function extractLinks(html, pageUrl) {
  const $ = cheerio.load(html); const found = new Map();
  const add = (raw, source, label = '') => {
    if (typeof raw !== 'string') return;
    let value = raw.trim().replaceAll('&amp;', '&').replaceAll('\\/', '/').replace(/^['"]|['"]$/g, '');
    if (!value || /^(?:data|blob|javascript):/i.test(value)) return;
    try {
      const u = new URL(value, pageUrl); if (!['http:', 'https:'].includes(u.protocol)) return;
      const url = u.href;
      if (!(VIDEO_EXT.test(url) || VIDEO_HINT.test(u.pathname))) return;
      if (!found.has(url)) found.set(url, { url, source, label: label || inferLabel(url), type: inferType(url), direct: VIDEO_EXT.test(url) });
    } catch {}
  };
  const inferLabel = (url) => { try { return decodeURIComponent(new URL(url).pathname.split('/').pop()).slice(0, 90) || 'Video'; } catch { return 'Video'; } };
  const inferType = (url) => { const m = url.match(/\.(mp4|webm|mov|m4v|ogv|ogg|m3u8|mpd)(?:$|[?#])/i); return m ? m[1].toUpperCase() : 'VIDEO'; };
  $('video, source').each((_, el) => { const e = $(el); add(e.attr('src'), 'Video/source element'); add(e.attr('data-src'), 'Lazy-loaded video element'); add(e.attr('data-video-src'), 'Video data attribute'); });
  $('a, link, meta').each((_, el) => { const e = $(el); const tag = el.tagName.toLowerCase(); add(e.attr('href'), `${tag} link`); add(e.attr('content'), 'Metadata'); add(e.attr('data-src'), 'Lazy-loaded media'); });
  $('video').each((_, el) => add($(el).attr('poster'), 'Video poster (not a video)', 'Poster image'));
  $('script[type="application/ld+json"]').each((_, el) => {
    try { const data = JSON.parse($(el).text()); const walk = (v) => { if (!v) return; if (typeof v === 'string') add(v, 'Structured data'); else if (Array.isArray(v)) v.forEach(walk); else if (typeof v === 'object') Object.values(v).forEach(walk); }; walk(data); } catch {}
  });
  const patterns = [/(?:https?:)?\\?\/\\?\/[A-Za-z0-9._~:/?#\[\]@!$&'()*+,;=%-]+?\.(?:mp4|webm|mov|m4v|ogv|ogg|m3u8|mpd)(?:\?[A-Za-z0-9._~:/?#\[\]@!$&'()*+,;=%-]*)?/gi];
  for (const re of patterns) for (const m of html.matchAll(re)) add(m[0], 'Page source');
  // Remove poster images from downloadable results; posters are not video files.
  return [...found.values()].filter(x => x.source !== 'Video poster (not a video)').slice(0, 100);
}
async function requestVideoProbe(raw) {
  let current = raw;
  for (let hop = 0; hop <= 4; hop++) {
    await validatePublicUrl(current);
    let response;
    try {
      response = await fetch(current, {
        method: 'GET', redirect: 'manual', signal: AbortSignal.timeout(9000),
        headers: {
          'user-agent': 'Mozilla/5.0 (compatible; LinkFinderPublic/2.2)',
          'accept': 'video/*,application/octet-stream;q=0.9,*/*;q=0.2',
          'range': 'bytes=0-1023'
        }
      });
    } catch { return { ok: false, reason: 'Could not verify the video file.' }; }
    if ([301,302,303,307,308].includes(response.status)) {
      const location = response.headers.get('location');
      try { await response.body?.cancel(); } catch {}
      if (!location) return { ok: false, reason: 'Invalid media redirect.' };
      current = new URL(location, current).href;
      continue;
    }
    const contentType = (response.headers.get('content-type') || '').toLowerCase().split(';')[0].trim();
    const contentLength = Number(response.headers.get('content-length')) || null;
    if (![200, 206].includes(response.status) || contentType === 'text/html' || contentType === 'application/json') {
      try { await response.body?.cancel(); } catch {}
      return { ok: false, reason: 'The URL did not return a public video response.' };
    }
    let head = Buffer.alloc(0);
    try {
      const reader = response.body?.getReader();
      if (reader) {
        const { value } = await reader.read();
        if (value) head = Buffer.from(value).subarray(0, 1024);
        await reader.cancel();
      }
    } catch { return { ok: false, reason: 'Could not read the video response.' }; }
    const signature = head.length >= 8 && (
      head.subarray(4, 8).toString('ascii') === 'ftyp' ||
      head.subarray(0, 4).equals(Buffer.from([0x1a,0x45,0xdf,0xa3])) ||
      head.subarray(0, 4).toString('ascii') === 'OggS' ||
      head.subarray(0, 4).toString('ascii') === 'RIFF' ||
      head.subarray(0, 3).toString('ascii') === 'FLV'
    );
    const mimeOkay = contentType.startsWith('video/') || contentType === 'application/vnd.apple.mpegurl' || contentType === 'application/x-mpegurl';
    const genericOkay = contentType === 'application/octet-stream' && signature;
    if (!mimeOkay && !genericOkay) return { ok: false, reason: 'The response did not identify itself as a video file.' };
    if (head.length < 8) return { ok: false, reason: 'The video response was empty or incomplete.' };
    return { ok: true, finalUrl: current, contentType: contentType || 'video', contentLength };
  }
  return { ok: false, reason: 'Too many media redirects.' };
}
async function verifyVideoLinks(links) {
  const candidates = links.filter(x => VIDEO_EXT.test(x.url) || x.type === 'VIDEO');
  const verified = [];
  let index = 0;
  const workers = Array.from({ length: 5 }, async () => {
    while (index < candidates.length) {
      const item = candidates[index++];
      const result = await requestVideoProbe(item.url);
      if (result.ok) {
        verified.push({ ...item, url: result.finalUrl, verified: true, contentType: result.contentType, size: result.contentLength });
      }
    }
  });
  await Promise.all(workers);
  const unique = new Map();
  for (const item of verified) unique.set(item.url, item);
  return [...unique.values()];
}
async function scanOne(raw) {
  const input = String(raw || '').trim(); if (!input || input.length > 2048) throw new Error('Enter a webpage URL (maximum 2,048 characters).');
  const parsed = await validatePublicUrl(input);
  const page = await fetchPublicPage(parsed.href);
  const candidates = extractLinks(page.html, page.finalUrl);
  const links = await verifyVideoLinks(candidates);
  return { inputUrl: parsed.href, pageUrl: page.finalUrl, count: links.length, candidateCount: candidates.length, links, note: links.length ? '' : 'No working direct video files could be verified. Broken URLs, HTML pages, playlists and inaccessible media are excluded.' };
}
app.post('/api/extract', async (req, res) => {
  try { res.json(await scanOne(req.body?.url)); }
  catch (e) { res.status(400).json({ error: e.message || 'The scan could not be completed.' }); }
});
app.post('/api/extract-source', async (req, res) => {
  try {
    const rawUrl = String(req.body?.url || '').trim();
    const html = req.body?.html;
    if (!rawUrl || rawUrl.length > 2048) throw new Error('Enter the public webpage URL (maximum 2,048 characters).');
    const parsed = await validatePublicUrl(rawUrl);
    if (typeof html !== 'string' || !html.trim()) throw new Error('Paste the webpage HTML source first.');
    if (Buffer.byteLength(html, 'utf8') > MAX_HTML) throw new Error('The pasted HTML is larger than the 6 MB scan limit.');
    const candidates = extractLinks(html, parsed.href);
    const links = await verifyVideoLinks(candidates);
    res.json({ inputUrl: parsed.href, pageUrl: parsed.href, count: links.length, candidateCount: candidates.length, links, note: links.length ? '' : 'No working direct video files could be verified from the supplied source.' });
  } catch (e) { res.status(400).json({ error: e.message || 'The supplied page source could not be scanned.' }); }
});
app.post('/api/batch', async (req, res) => {
  const urls = Array.isArray(req.body?.urls) ? req.body.urls : [];
  if (!urls.length || urls.length > MAX_URLS) return res.status(400).json({ error: `Add between 1 and ${MAX_URLS} webpage URLs.` });
  const results = [];
  for (const url of urls) {
    try { results.push({ ok: true, ...(await scanOne(url)) }); }
    catch (e) { results.push({ ok: false, inputUrl: String(url).slice(0, 2048), error: e.message || 'Scan failed.' }); }
  }
  res.json({ total: results.length, results });
});
app.get('/api/health', (_req, res) => res.json({ ok: true, name: 'LINKFINDER', version: '2.2.0', mode: 'public-pages-only', verification: 'HEAD plus ranged GET' }));
app.use((err, _req, res, _next) => { res.status(400).json({ error: err?.type === 'entity.too.large' ? 'Request too large.' : 'Invalid request. Please try again.' }); });
app.listen(PORT, '0.0.0.0', () => console.log(`LINKFINDER PRO listening on ${PORT}`));
