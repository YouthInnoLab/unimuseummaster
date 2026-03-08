# UniMuseumMaster

Universal interactive museum assistant backend with OpenAI integration for:
- photo analysis
- mode-based narration (`summary`, `details`, `intensive`)
- voice playback generation
- saved history + later export

## Stack
- Node.js + TypeScript + Express
- OpenAI API (`responses` for vision/text, `audio.speech` for TTS)
- JSON file store (`data/db/unimuseum.json`)
- Local file storage for uploads/audio/exports

## Quick Start
1. Install dependencies:
```bash
npm install
```
2. Create env file:
```bash
copy .env.example .env
```
3. Set `OPENAI_API_KEY` in `.env`.
4. Start server:
```bash
npm run dev
```

## Project Layout
```text
src/
  app.ts
  server.ts
  config.ts
  db.ts
  openai-service.ts
  knowledge-base.ts
  types.ts
  utils.ts
docs/
  api-spec.md
data/
  knowledge/
apps/
  web/
  web-next/
```

## Basic Flow
1. Create session:
```bash
curl -X POST http://localhost:3000/v1/sessions -H "Content-Type: application/json" -d "{}"
```
2. Analyze photo:
```bash
curl -X POST http://localhost:3000/v1/photos/analyze \
  -F "file=@./sample.jpg" \
  -F "session_id=<session-id>" \
  -F "museum_code=global"
```
3. Generate narration:
```bash
curl -X POST http://localhost:3000/v1/responses/generate \
  -H "Content-Type: application/json" \
  -d '{
    "session_id":"<session-id>",
    "photo_id":"<photo-id>",
    "vision_result_id":"<vision-result-id>",
    "mode":"summary",
    "language":"en"
  }'
```
4. Synthesize audio:
```bash
curl -X POST http://localhost:3000/v1/audio/synthesize \
  -H "Content-Type: application/json" \
  -d '{"record_id":"<record-id>","voice_id":"alloy","audio_format":"mp3"}'
```

## Notes
- This is an MVP backend scaffold. It is designed to be extended with:
  - museum-specific KB ingestion
  - stronger retrieval/ranking
  - authentication and access control
  - object storage (S3/GCS) and CDN
- Frontend is available at `http://localhost:3000/app` after starting the server.
- Mobile usage: open the same URL on phone browser (same network), then use camera upload in the UI.
- Next.js frontend is in `apps/web-next` and runs at `http://localhost:3100`.
