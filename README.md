# Video Direct Link Extractor

A small Node.js + Express website that scans webpage HTML for publicly exposed direct video URLs.

## Run locally

1. Install Node.js 18 or newer.
2. In this folder run `npm install`.
3. Run `npm start`.
4. Open `http://localhost:3000`.

## Deploy on Render

- Create a new **Web Service** from this folder/repository.
- Build command: `npm install`
- Start command: `npm start`
- Runtime: Node

## Notes and limitations

- This extracts URLs exposed in returned HTML (video/source tags, common metadata and direct media URLs in page source).
- Some sites load video URLs using JavaScript after page load, require authentication, use protected/segmented streaming, or block automated requests. Those may not work.
- This project does not bypass DRM, logins, paywalls, access controls, or download restrictions.
- Use only with media you are permitted to access and download.
- The server validates public host addresses and re-validates redirects to reduce server-side request forgery risk. Deploy behind normal platform network protections and keep dependencies updated.
