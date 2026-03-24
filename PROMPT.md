# YouTube Fact-Checker — Build Spec

## What to Build

A Next.js web application that takes a YouTube video URL, extracts the full transcript, identifies every factual claim made in the video, and fact-checks each one using web search and AI analysis. The primary use case is **health and nutrition content** — think supplement claims, diet advice, longevity tips, etc.

## Core Flow

1. **User pastes YouTube URL** into input field
2. **App extracts the full transcript** (use `youtube-transcript` npm package or YouTube's timedtext API)
3. **AI analyzes the transcript** to extract every distinct factual claim (especially health/nutrition/science claims)
4. **Each claim is fact-checked** using web search (Brave Search API or similar) + AI reasoning
5. **Results displayed as an infographic-style layout** — visual, scannable, color-coded by verdict

## Tech Stack

- **Framework:** Next.js 14+ (App Router)
- **Styling:** Tailwind CSS
- **AI:** OpenAI API (GPT-4o or similar) for claim extraction and fact-checking analysis
- **Transcript:** `youtube-transcript` npm package (or `youtubei.js` — whatever works best)
- **Search:** Use Brave Search API for fact-checking research (key: check env vars)
- **Language:** TypeScript throughout

## Architecture

### API Routes (Next.js Route Handlers)

1. `POST /api/transcript` — Takes YouTube URL, returns full transcript text
2. `POST /api/analyze` — Takes transcript, uses AI to extract all factual claims as structured JSON
3. `POST /api/factcheck` — Takes a claim, searches the web, uses AI to evaluate evidence and return a verdict

### Data Model

```typescript
interface Claim {
  id: string;
  text: string;           // The claim as stated in the video
  category: string;       // e.g. "Nutrition", "Exercise", "Supplements", "Sleep", "Longevity"
  timestamp?: string;     // Approximate timestamp in video
  verdict: 'true' | 'mostly-true' | 'mixed' | 'mostly-false' | 'false' | 'unverifiable';
  confidence: number;     // 0-100
  explanation: string;    // Why this verdict
  sources: Source[];      // Supporting/contradicting sources
}

interface Source {
  title: string;
  url: string;
  snippet: string;
  supports: boolean;      // Does this source support or contradict the claim?
}

interface AnalysisResult {
  videoTitle: string;
  videoUrl: string;
  channelName: string;
  totalClaims: number;
  claims: Claim[];
  overallScore: number;   // 0-100 credibility score
  summary: string;        // Brief overall assessment
}
```

### Frontend Pages

1. **Home / Input Page** — URL input + "Analyze" button. Show recent analyses if any.
2. **Results Page** — The infographic view:
   - Video info header (title, channel, thumbnail)
   - Overall credibility score (big, visual)
   - Summary assessment
   - Claims grid/list — each claim as a card with:
     - The claim text
     - Category badge
     - Verdict indicator (color-coded: green/yellow/orange/red)
     - Confidence meter
     - Expandable explanation + sources
   - Category breakdown (how many true/false per category)
   - Stats bar (total claims, % verified, etc.)

### Processing Flow (Important)

The analysis should stream/update progressively:
1. Show "Extracting transcript..." with progress
2. Show "Analyzing claims..." — display claims as they're extracted
3. Show "Fact-checking..." — update each claim card as its verdict comes in
4. Final render with all results

Use Server-Sent Events (SSE) or polling for progressive updates.

## Environment Variables Needed

```
OPENAI_API_KEY=         # For claim extraction and analysis
BRAVE_API_KEY=          # For web search fact-checking (check if already set in system env)
```

Check if these are already available in the environment. The Brave API key might already be configured system-wide.
Look in ~/.bashrc, /etc/environment, or try `env | grep -i brave` and `env | grep -i openai`.

## Key Implementation Details

- **Claim extraction prompt** should be tuned for health/nutrition content — look for specific dosages, mechanisms, study references, causal claims ("X causes Y"), recommendations
- **Fact-checking** should search for each claim individually, find 3-5 sources, then synthesize a verdict
- **Be skeptical by default** — health misinformation is common. Flag appeals to authority, cherry-picked studies, correlation≠causation
- **Handle edge cases:** Videos without transcripts, very long videos (chunk the transcript), non-English content
- **Rate limiting:** Don't blast 50 parallel API calls. Process claims in batches of 3-5.

## What NOT to Worry About

- Auth/login — this is a personal tool
- Database — in-memory or localStorage is fine
- Mobile optimization — desktop-first is fine (but don't break on mobile)
- SEO — doesn't matter

## Run & Deploy

- Should work with `npm run dev` locally
- Deployable to Vercel with zero config
- Create a proper `package.json` with all deps

## Final Notes

Focus on getting the **functionality solid first** — transcript extraction, claim parsing, fact-checking pipeline. The frontend design will get a separate polish pass. But make the UI functional and well-structured so the design pass has good bones to work with.

When completely finished, run this command to notify me:
openclaw system event --text "Done: YouTube Fact-Checker app built — transcript extraction, AI claim analysis, web-search fact-checking, infographic results page. Ready for frontend design pass." --mode now
