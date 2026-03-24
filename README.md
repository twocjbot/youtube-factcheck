# YouTube Fact-Checker

Next.js 14 app that extracts YouTube transcripts, identifies factual claims, and fact-checks each claim using Brave Search + OpenAI.

## Requirements

- Node.js 20+
- Codex CLI authenticated (OAuth tokens at `~/.codex/auth.json`) — OR `OPENAI_API_KEY` / `GROQ_API_KEY`
- `BRAVE_API_KEY`

## Setup

```bash
cp .env.example .env.local
npm install
npm run dev
```

Open `http://localhost:3000`.

## API Routes

- `POST /api/transcript` `{ videoUrl }` -> transcript + timed transcript
- `POST /api/analyze` `{ transcript }` -> extracted claims
- `POST /api/factcheck` `{ claim, index? }` -> verdict for one claim
- `POST /api/pipeline` `{ videoUrl }` -> SSE stream for full progressive run

## Notes

- Health/nutrition claims are prioritized in prompts.
- Transcript analysis is chunked for long videos.
- Fact-checking runs in batches of 4 claims to avoid API bursts.
- If a video has no transcript, the API returns a clear error.
