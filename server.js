const express = require('express');
const cheerio = require('cheerio');
const dns = require('node:dns').promises;
const net = require('node:net');
const path = require('node:path');

const app = express();
app.use(express.json({ limit: '20kb' }));
app.use(express.static(path.join(__dirname, 'public')));

function isPrivateAddress(ip) {
  if (net.isIPv4(ip)) {
    const p = ip.split('.').map(Number);
    return p[0] === 10 || p[0] === 127 || p[0] === 0 ||
      (p[0] === 169 && p[1] === 254) || (p[0] === 172 && p[1] >= 16 && p[1] <= 31) ||
      (p[0] === 192 && p[1] === 168) || p[0] >= 224;
  }
  if (net.isIPv6(ip)) {
    const x = ip.toLowerCase();
    return x === '::1' || x === '::' || x.startsWith('fc') || x.startsWith('fd') || x.startsWith('fe80:') || x.startsWith('::ffff:127.');
  }
  return true;
}

async function validatePublicUrl(raw) {
  let u;
  try { u = new URL(raw); } catch { throw new Error('Please enter a valid webpage URL.'); }
  if (!['http:', 'https:'].includes(u.protocol)) throw new Error('Only HTTP and HTTPS webpage URLs are supported.');
  if (u.username || u.password) throw new Error('URLs containing login credentials are not supported.');
  const host = u.hostname.toLowerCase();
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local')) throw new Error('Private/local addresses are not supported.');
  if (net.isIP(host)) {
    if (isPrivateAddress(host)) throw new Error('Private network addresses are not supported.');
  } else {
    const records = await dns.lookup(host, { all: true });
    if (!records.length || records.some(r => isPrivateAddress(r.address))) throw new Error('This host does not resolve to a public address.');
  }
  return u;
}

async function safeFetch(startUrl) {
  let current = startUrl;
  for (let i = 0; i < 5; i++) {
    await validatePublicUrl(current);
    const response = await fetch(current, {
      redirect: 'manual',
      signal: AbortSignal.timeout(15000),
      headers: { 'user-agent': 'Mozilla/5.0 (compatible; PublicVideoLinkExtractor/1.0)', 'accept': 'text/html,application/xhtml+xml' }
    });
    if ([301,302,303,307,308].includes(response.status)) {
      const location = response.headers.get('location');
      if (!location) throw new Error('The website returned an invalid redirect.');
      current = new URL(location, current).href;
      continue;
    }
    if (!response.ok) throw new Error(`The webpage returned HTTP ${response.status}.`);
    const type = response.headers.get('content-type') || '';
    if (!type.includes('text/html') && !type.includes('application/xhtml+xml')) throw new Error('The supplied URL does not appear to be an HTML webpage.');
    const html = await response.text();
    if (html.length > 8_000_000) throw new Error('This webpage is too large to process (8 MB limit).');
    return { html, finalUrl: current };
  }
  throw new Error('Too many redirects.');
}

function extractLinks(html, pageUrl) {
  const $ = cheerio.load(html);
  const found = new Map();
  const add = (raw, source) => {
    if (!raw || typeof raw !== 'string') return;
    let value = raw.trim().replaceAll('&amp;', '&').replaceAll('\\/', '/');
    if (!value || value.startsWith('data:') || value.startsWith('blob:')) return;
    try {
      const url = new URL(value, pageUrl);
      if (!['http:', 'https:'].includes(url.protocol)) return;
      const looksVideo = /\.(mp4|webm|mov|m4v|ogv)(?:$|[?#])/i.test(url.href) || /video|videoplayback|manifest/i.test(url.pathname);
      if (looksVideo && !found.has(url.href)) found.set(url.href, { url: url.href, source });
    } catch {}
  };
  $('video').each((_, el) => {
    add($(el).attr('src'), 'video element');
    add($(el).attr('data-src'), 'video element');
    $(el).find('source').each((__, s) => { add($(s).attr('src'), 'source element'); add($(s).attr('data-src'), 'source element'); });
  });
  $('source, a, meta').each((_, el) => {
    const tag = el.tagName.toLowerCase();
    add($(el).attr('src'), tag);
    add($(el).attr('href'), tag);
    add($(el).attr('content'), tag);
    add($(el).attr('data-src'), tag);
  });
  const patterns = [/(?:https?:)?\\?\/?\\?\/[A-Za-z0-9._~:/?#\[\]@!$&'()*+,;=%-]+?\.(?:mp4|webm|mov|m4v|ogv)(?:\?[A-Za-z0-9._~:/?#\[\]@!$&'()*+,;=%-]*)?/gi];
  for (const pattern of patterns) {
    for (const match of html.matchAll(pattern)) add(match[0].replaceAll('\\/', '/'), 'page source');
  }
  return [...found.values()].slice(0, 100);
}

app.post('/api/extract', async (req, res) => {
  try {
    const input = String(req.body?.url || '').trim();
    if (!input || input.length > 2048) return res.status(400).json({ error: 'Enter a webpage URL (maximum 2048 characters).' });
    const parsed = await validatePublicUrl(input);
    const pexels = parsed.hostname === 'pexels.com' || parsed.hostname.endsWith('.pexels.com');
    let result;
    if (pexels) {
      const match = parsed.pathname.match(/(?:video\/)(?:[^/]+-)?(\d+)(?:\/|$)/);
      if (match) {
        // Pexels' public webpage HTML is parsed below; no API key or access-control bypass is used.
        result = await safeFetch(parsed.href);
      } else result = await safeFetch(parsed.href);
    } else result = await safeFetch(parsed.href);
    const links = extractLinks(result.html, result.finalUrl);
    res.json({ pageUrl: result.finalUrl, count: links.length, links, note: links.length ? '' : 'No direct video files were exposed in the page HTML. The site may load video dynamically or restrict automated access.' });
  } catch (err) {
    res.status(400).json({ error: err.message || 'Could not extract links from this webpage.' });
  }
});

const port = process.env.PORT || 3000;
app.listen(port, '0.0.0.0', () => console.log(`Video extractor running on port ${port}`));
