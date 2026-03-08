# UniMuseum Next.js Frontend

React/Next.js frontend for the UniMuseum backend API with:
- modular component/state architecture
- mobile-friendly upload flow
- PWA manifest + service worker + offline shell fallback

## Run
1. Install dependencies:
```bash
cd apps/web-next
npm install
```
2. Start dev server:
```bash
npm run dev
```
3. Open:
`http://localhost:3100`

## Backend integration
- Default API base URL in UI: `http://localhost:3000`
- Ensure backend is running from project root:
```bash
npm run dev
```

## PWA behavior
- Service worker: `public/sw.js`
- Manifest: `public/manifest.webmanifest`
- Offline shell page: `public/offline.html`

The app shell is cached for offline use; API calls still require network.
