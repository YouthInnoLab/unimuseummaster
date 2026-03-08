# UniMuseum API Spec (MVP)

## Base URL
`http://localhost:3000`

## Endpoints

### `POST /v1/sessions`
Create a session.

### `POST /v1/photos/analyze`
Multipart form with:
- `file`: image file
- `session_id`: optional
- `museum_id`: optional
- `museum_code`: optional (used by local KB retrieval)
- `language`: optional

### `POST /v1/responses/generate`
Body:
```json
{
  "session_id": "uuid",
  "photo_id": "uuid",
  "vision_result_id": "uuid",
  "mode": "summary",
  "language": "en",
  "museum_name": "Example Museum",
  "museum_id": "museum-id",
  "museum_code": "met"
}
```

### `POST /v1/audio/synthesize`
Body:
```json
{
  "record_id": "uuid",
  "voice_id": "alloy",
  "audio_format": "mp3"
}
```

### `GET /v1/records?session_id=<id>&limit=20&offset=0`
List records in a session.

### `GET /v1/records/:recordId`
Fetch one record including audio link if available.

### `POST /v1/records/:recordId/export`
Body:
```json
{"format":"txt"}
```
