#https://test-vid.onrender.com

# LINKFINDER PRO — Public Video URL Extractor

A responsive webpage scanner that finds video URLs already exposed in publicly accessible HTML. No paid API, API key, account, or website login is required.

## Features
- Responsive premium dark interface
- Single-page extraction
- Batch scan of up to 10 URLs
- Scans `<video>` and `<source>` elements, common lazy-load attributes, anchors, metadata, JSON-LD and public video URLs embedded in page source
- Deduplicates results and labels likely direct file URLs versus stream/manifest URLs
- Copy one link or all detected links
- JSON API responses with readable errors
- Basic request throttling, input limits, redirect checks, public-host validation and HTML size/time limits

## Important limitations
This is a public HTML scanner, not a universal downloader. It cannot execute a website's JavaScript, sign in, bypass access controls, defeat DRM, or retrieve media hidden behind protected APIs. Some public pages may still block automated requests or expose only a player rather than a direct file. Resolution and bitrate are not guessed; they are shown only if a source provides them (the current scanner does not probe media files).

## Run locally
Requires Node.js 20 or newer.

```bash
npm install
npm start
```
Open `http://localhost:3000`.

## Deploy on Render
Create a **Web Service** from this folder/repository:
- Runtime: Node
- Build command: `npm install`
- Start command: `npm start`
- Environment: no API key required

Render supplies `PORT` automatically.

## API
- `GET /api/health` — service status
- `POST /api/extract` — body `{ "url": "https://example.com/video-page" }`
- `POST /api/batch` — body `{ "urls": ["https://example.com/page-1", "https://example.com/page-2"] }`

Only use extracted media URLs in accordance with the website's terms and creator permissions.
