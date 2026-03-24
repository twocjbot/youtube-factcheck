import OpenAI from 'openai';
import type { ExtractedClaim, Source, Verdict } from '@/types/factcheck';

const MODEL = process.env.LLM_MODEL || 'llama-3.3-70b-versatile';

function getClient(): OpenAI {
  const apiKey = process.env.OPENAI_API_KEY || process.env.GROQ_API_KEY;
  const baseURL = process.env.LLM_BASE_URL || (process.env.GROQ_API_KEY && !process.env.OPENAI_API_KEY
    ? 'https://api.groq.com/openai/v1'
    : undefined);

  if (!apiKey) {
    throw new Error('Missing OPENAI_API_KEY or GROQ_API_KEY environment variable.');
  }

  return new OpenAI({ apiKey, baseURL });
}

function safeJsonParse<T>(payload: string): T {
  try {
    return JSON.parse(payload) as T;
  } catch (error) {
    throw new Error(`Invalid JSON from model: ${(error as Error).message}`);
  }
}

function chunkText(input: string, maxChars = 12000): string[] {
  if (input.length <= maxChars) return [input];

  const chunks: string[] = [];
  let start = 0;
  while (start < input.length) {
    let end = Math.min(start + maxChars, input.length);
    if (end < input.length) {
      const breakIndex = input.lastIndexOf(' ', end);
      if (breakIndex > start + 1000) end = breakIndex;
    }

    chunks.push(input.slice(start, end));
    start = end;
  }

  return chunks;
}

export async function extractClaims(transcript: string): Promise<ExtractedClaim[]> {
  const client = getClient();
  const chunks = chunkText(transcript, 14000);
  const allClaims: ExtractedClaim[] = [];

  for (const [index, chunk] of chunks.entries()) {
    const completion = await client.chat.completions.create({
      model: MODEL,
      temperature: 0.1,
      response_format: { type: 'json_object' },
      messages: [
        {
          role: 'system',
          content:
            'You extract factual claims from YouTube transcripts. Focus on health, nutrition, supplements, exercise, sleep, longevity, disease risk, causal mechanisms, dosage claims, and study-based claims. Exclude opinions or personal anecdotes unless they make factual assertions. Return strict JSON only.'
        },
        {
          role: 'user',
          content: `Transcript chunk ${index + 1}/${chunks.length}:\n\n${chunk}\n\nReturn JSON: {"claims":[{"text":"...","category":"Nutrition|Supplements|Exercise|Sleep|Longevity|Medical|General","timestamp":"optional m:ss"}]}`
        }
      ]
    });

    const raw = completion.choices[0]?.message?.content ?? '{"claims":[]}';
    const parsed = safeJsonParse<{ claims?: ExtractedClaim[] }>(raw);
    const claims = parsed.claims ?? [];

    for (const claim of claims) {
      const text = claim.text?.trim();
      if (!text || text.length < 20) continue;
      allClaims.push({
        text,
        category: claim.category?.trim() || 'General',
        timestamp: claim.timestamp?.trim() || undefined
      });
    }
  }

  const seen = new Set<string>();
  const deduped = allClaims.filter((claim) => {
    const key = claim.text.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  return deduped;
}

export interface FactCheckDecision {
  verdict: Verdict;
  confidence: number;
  explanation: string;
  sourceAssessments: Array<{ url: string; supports: boolean }>;
}

export async function evaluateClaimWithSources(claim: string, sources: Source[]): Promise<FactCheckDecision> {
  const client = getClient();

  const completion = await client.chat.completions.create({
    model: MODEL,
    temperature: 0.1,
    response_format: { type: 'json_object' },
    messages: [
      {
        role: 'system',
        content:
          'You are a skeptical medical fact-checking analyst. Prioritize high-quality evidence (systematic reviews, RCTs, major health agencies). Penalize overconfident causal claims from weak evidence. Return strict JSON only.'
      },
      {
        role: 'user',
        content: `Claim: ${claim}\n\nSources:\n${sources
          .map(
            (source, i) =>
              `${i + 1}. ${source.title}\nURL: ${source.url}\nSnippet: ${source.snippet || 'N/A'}`
          )
          .join('\n\n')}\n\nReturn JSON: {"verdict":"true|mostly-true|mixed|mostly-false|false|unverifiable","confidence":0-100,"explanation":"2-4 sentence concise rationale","sourceAssessments":[{"url":"source url","supports":true|false}]}`
      }
    ]
  });

  const raw = completion.choices[0]?.message?.content ?? '{}';
  const parsed = safeJsonParse<FactCheckDecision>(raw);

  const verdicts: Verdict[] = ['true', 'mostly-true', 'mixed', 'mostly-false', 'false', 'unverifiable'];
  const verdict = verdicts.includes(parsed.verdict) ? parsed.verdict : 'unverifiable';

  return {
    verdict,
    confidence: Math.min(100, Math.max(0, Math.round(parsed.confidence ?? 50))),
    explanation: parsed.explanation || 'Not enough reliable evidence to confidently verify this claim.',
    sourceAssessments: Array.isArray(parsed.sourceAssessments) ? parsed.sourceAssessments : []
  };
}

export async function summarizeOverall(claims: Array<{ verdict: Verdict; text: string }>): Promise<string> {
  const client = getClient();

  const completion = await client.chat.completions.create({
    model: MODEL,
    temperature: 0.2,
    messages: [
      {
        role: 'system',
        content:
          'Write a concise summary of fact-check findings for a health/nutrition video. Mention reliability pattern, common weaknesses, and practical caution. 3-4 sentences.'
      },
      {
        role: 'user',
        content: claims.map((claim, i) => `${i + 1}. [${claim.verdict}] ${claim.text}`).join('\n')
      }
    ]
  });

  return completion.choices[0]?.message?.content?.trim() || 'The video includes a mix of accurate and questionable claims. Review source quality before applying advice.';
}
