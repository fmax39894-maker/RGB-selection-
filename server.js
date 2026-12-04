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
const rate = new Map();

app.disable('x-powered-by');
app.use(express.json({ limit: '7mb' }));

// Log API requests so extraction failures are visible in Render logs.
app.use((req, res, next) => {
  if (!req.path.startsWith('/api/')) return next();
  const started = Date.now();
  console.log(`[API] ${req.method} ${req.path} started`);
  res.on('finish', () => {
    console.log(`[API] ${req.method} ${req.path} -> ${res.statusCode} (${Date.now() - started}ms)`);
  });
  next();
});

app.use((req, res, next) => {
  const now = Date.now();
  const key = req.ip || req.socket.remoteAddress || 'unknown';
  const entry = rate.get(key) || { start: now, count: 0 };
  if (now - entry.start > 60_000) { entry.start = now; entry.count = 0; }
  entry.count++;
  rate.set(key, entry);
  if (entry.count > 30 && req.path.startsWith('/api/')) {
    return res.status(429).json({ error: 'Too many scans. Please wait a minute and try again.' });
  }
  next();
});

app.use(express.static(path.join(__dirname, 'public'), { maxAge: '1h' }));

function isPrivateAddress(ip) {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split('.').map(Number);
    return a === 0 || a === 10 || a === 127 || a >= 224 ||
      (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127);
  }
  if (net.isIPv6(ip)) {
    const x = ip.toLowerCase();
    return x === '::' || x === '::1' || x.startsWith('fc') || x.startsWith('fd') ||
      x.startsWith('fe80:') || x.startsWith('ff') || x.startsWith('::ffff:127.') ||
      x.startsWith('::ffff:10.') || x.startsWith('::ffff:192.168.');
  }
  return true;
}

async function validatePublicUrl(raw) {
  let u;
  try { u = new URL(raw); }
  catch { throw new Error('Enter a complete webpage URL, including https://'); }
  if (!['http:', 'https:'].includes(u.protocol)) throw new Error('Only public HTTP and HTTPS webpages are supported.');
  if (u.username || u.password) throw new Error('URLs containing login credentials are not allowed.');
  const host = u.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (!host || host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal')) {
    throw new Error('Private or local network addresses are not supported.');
  }
  if (net.isIP(host)) {
    if (isPrivateAddress(host)) throw new Error('Private network addresses are not supported.');
  } else {
    let records;
    try { records = await dns.lookup(host, { all: true, verbatim: true }); }
    catch { throw new Error('The website domain could not be resolved.'); }
    if (!records.length || records.some(r => isPrivateAddress(r.address))) {
      throw new Error('This website does not resolve exclusively to public addresses.');
    }
  }
  return u;
}

async function readLimited(response) {
  const reader = response.body?.getReader();
  if (!reader) return '';
  const chunks = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_HTML) {
      await reader.cancel();
      throw new Error('The webpage is larger than the 6 MB scan limit.');
    }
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
        redirect: 'manual',
        signal: AbortSignal.timeout(18_000),
        headers: {
          'user-agent': 'Mozilla/5.0 (compatible; LinkFinderPublic/3.1)',
          'accept': 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.5'
        }
      });
    } catch (e) {
      if (e.name === 'TimeoutError') throw new Error('The website took too long to respond.');
      throw new Error('Could not connect. The website may block automated requests.');
    }
    if ([301, 302, 303, 307, 308].includes(response.status)) {
      const location = response.headers.get('location');
      try { await response.body?.cancel(); } catch {}
      if (!location) throw new Error('The website returned an incomplete redirect.');
      current = new URL(location, current).href;
      continue;
    }
    if (!response.ok) {
      try { await response.body?.cancel(); } catch {}
      if (response.status === 403) throw new Error('HTTP 403: This website blocks requests from the LINKFINDER server. This restriction cannot be bypassed by the extractor.');
      if (response.status === 429) throw new Error('HTTP 429: The website is rate-limiting automated requests. Wait and try later.');
      throw new Error(`The website responded with HTTP ${response.status}.`);
    }
    const type = (response.headers.get('content-type') || '').toLowerCase();
    if (!type.includes('text/html') && !type.includes('application/xhtml+xml')) {
      try { await response.body?.cancel(); } catch {}
      throw new Error('This URL did not return an HTML webpage. Paste the page URL, not a media URL.');
    }
    return { html: await readLimited(response), finalUrl: current };
  }
  throw new Error('The webpage redirected too many times.');
}

function inferLabel(url) {
  try { return decodeURIComponent(new URL(url).pathname.split('/').pop()).slice(0, 90) || 'Video'; }
  catch { return 'Video'; }
}
function inferType(url) {
  const match = url.match(/\.(mp4|webm|mov|m4v|ogv|ogg)(?:$|[?#])/i);
  return match ? match[1].toUpperCase() : 'VIDEO';
}

function extractLinks(html, pageUrl) {
  const $ = cheerio.load(html);
  const found = new Map();
  const add = (raw, source, label = '') => {
    if (typeof raw !== 'string') return;
    const value = raw.trim().replaceAll('&amp;', '&').replaceAll('\\/', '/').replace(/^['"]|['"]$/g, '');
    if (!value || /^(?:data|blob|javascript):/i.test(value)) return;
    try {
      const u = new URL(value, pageUrl);
      if (!['http:', 'https:'].includes(u.protocol)) return;
      // Only ordinary downloadable video files are listed. Playlists/manifests are excluded.
      if (!VIDEO_EXT.test(u.href)) return;
      if (!found.has(u.href)) found.set(u.href, {
        url: u.href, source, label: label || inferLabel(u.href), type: inferType(u.href)
      });
    } catch {}
  };

  $('video, source').each((_, el) => {
    const e = $(el);
    add(e.attr('src'), 'Video/source element');
    add(e.attr('data-src'), 'Lazy-loaded video element');
    add(e.attr('data-video-src'), 'Video data attribute');
  });
  $('a, link, meta').each((_, el) => {
    const e = $(el);
    const tag = el.tagName.toLowerCase();
    add(e.attr('href'), `${tag} link`);
    add(e.attr('content'), 'Metadata');
    add(e.attr('data-src'), 'Lazy-loaded media');
  });

  const pattern = /(?:https?:)?\\?\/\\?\/[A-Za-z0-9._~:/?#\[\]@!$&'()*+,;=%-]+?\.(?:mp4|webm|mov|m4v|ogv|ogg)(?:\?[A-Za-z0-9._~:/?#\[\]@!$&'()*+,;=%-]*)?/gi;
  for (const match of html.matchAll(pattern)) add(match[0], 'Page source');
  return [...found.values()].slice(0, 100);
}

function hasKnownVideoSignature(buffer) {
  if (buffer.length >= 12 && buffer.subarray(4, 8).toString('ascii') === 'ftyp') return true; // MP4/MOV
  if (buffer.length >= 4 && buffer.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]))) return true; // WebM/Matroska
  if (buffer.length >= 4 && buffer.subarray(0, 4).toString('ascii') === 'OggS') return true;
  if (buffer.length >= 4 && buffer.subarray(0, 4).toString('ascii') === 'RIFF') return true;
  if (buffer.length >= 3 && buffer.subarray(0, 3).toString('ascii') === 'FLV') return true;
  return false;
}

async function requestVideoProbe(raw) {
  let current = raw;
  for (let hop = 0; hop <= 4; hop++) {
    await validatePublicUrl(current);
    let response;
    try {
      response = await fetch(current, {
        method: 'GET',
        redirect: 'manual',
        signal: AbortSignal.timeout(10_000),
        headers: {
          'user-agent': 'Mozilla/5.0 (compatible; LinkFinderPublic/3.1)',
          'accept': 'video/*,application/octet-stream;q=0.9,*/*;q=0.2',
          'range': 'bytes=0-1023'
        }
      });
    } catch {
      return { ok: false, reason: 'Could not verify the video file.' };
    }
    if ([301, 302, 303, 307, 308].includes(response.status)) {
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
      return { ok: false, reason: `Media request returned HTTP ${response.status}.` };
    }

    let head = Buffer.alloc(0);
    try {
      const reader = response.body?.getReader();
      if (reader) {
        const { value } = await reader.read();
        if (value) head = Buffer.from(value).subarray(0, 1024);
        await reader.cancel();
      }
    } catch {
      return { ok: false, reason: 'Could not read the video response.' };
    }

    if (!head.length || !hasKnownVideoSignature(head)) {
      return { ok: false, reason: 'The response did not contain a recognized video-file signature.' };
    }
    if (!(contentType.startsWith('video/') || contentType === 'application/octet-stream' || contentType === 'application/mp4')) {
      return { ok: false, reason: 'The server did not identify the response as a video file.' };
    }
    return { ok: true, finalUrl: current, contentType: contentType || 'video', contentLength };
  }
  return { ok: false, reason: 'Too many media redirects.' };
}

async function verifyVideoLinks(candidates) {
  const verified = [];
  let index = 0;
  const workers = Array.from({ length: 4 }, async () => {
    while (index < candidates.length) {
      const item = candidates[index++];
      const result = await requestVideoProbe(item.url);
      if (result.ok) verified.push({
        ...item,
        url: result.finalUrl,
        verified: true,
        contentType: result.contentType,
        size: result.contentLength
      });
    }
  });
  await Promise.all(workers);
  const unique = new Map();
  for (const item of verified) unique.set(item.url, item);
  return [...unique.values()];
}

async function scanOne(raw) {
  const input = String(raw || '').trim();
  if (!input || input.length > 2048) throw new Error('Enter a webpage URL (maximum 2,048 characters).');
  const parsed = await validatePublicUrl(input);
  const page = await fetchPublicPage(parsed.href);
  const candidates = extractLinks(page.html, page.finalUrl);
  const links = await verifyVideoLinks(candidates);
  return {
    inputUrl: parsed.href,
    pageUrl: page.finalUrl,
    count: links.length,
    candidateCount: candidates.length,
    links,
    note: links.length ? '' : 'No direct video files passed verification. The page may load video dynamically or block automated access.'
  };
}

app.post('/api/extract', async (req, res) => {
  try {
    const result = await scanOne(req.body?.url);
    res.json(result);
  } catch (error) {
    console.error('[EXTRACT ERROR]', error.stack || error.message);
    res.status(400).json({ error: error.message || 'The scan could not be completed.' });
  }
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
    res.json({ inputUrl: parsed.href, pageUrl: parsed.href, count: links.length, candidateCount: candidates.length, links });
  } catch (error) {
    console.error('[SOURCE ERROR]', error.stack || error.message);
    res.status(400).json({ error: error.message || 'The supplied page source could not be scanned.' });
  }
});

app.post('/api/batch', async (req, res) => {
  const urls = Array.isArray(req.body?.urls) ? req.body.urls : [];
  if (!urls.length || urls.length > MAX_URLS) {
    return res.status(400).json({ error: `Add between 1 and ${MAX_URLS} webpage URLs.` });
  }
  const results = [];
  for (const url of urls) {
    try { results.push({ ok: true, ...(await scanOne(url)) }); }
    catch (error) {
      console.error('[BATCH ITEM ERROR]', error.message);
      results.push({ ok: false, inputUrl: String(url).slice(0, 2048), error: error.message || 'Scan failed.' });
    }
  }
  res.json({ total: results.length, results });
});

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, name: 'LINKFINDER PRO', version: '3.1.0', mode: 'public-pages-only' });
});

// Unknown API routes always return JSON, never Express's HTML 404 page.
app.use('/api', (req, res) => {
  console.error(`[API 404] ${req.method} ${req.originalUrl}`);
  res.status(404).json({ error: 'API endpoint not found.', path: req.originalUrl });
});

app.use((error, _req, res, _next) => {
  console.error('[SERVER ERROR]', error.stack || error.message);
  const status = error?.type === 'entity.too.large' ? 413 : 400;
  res.status(status).json({ error: error?.type === 'entity.too.large' ? 'Request too large.' : (error.message || 'Invalid request. Please try again.') });
});

app.listen(PORT, '0.0.0.0', () => console.log(`LINKFINDER PRO listening on ${PORT}`));
