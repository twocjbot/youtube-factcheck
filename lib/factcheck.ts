import { braveSearch } from '@/lib/brave';
import { evaluateClaimWithSources, extractClaims, summarizeOverall } from '@/lib/ai';
import { fetchTranscriptFromUrl, fetchYouTubeMeta } from '@/lib/youtube';
import type { AnalysisResult, Claim, ExtractedClaim, Source, Verdict } from '@/types/factcheck';

function verdictScore(verdict: Verdict): number {
  switch (verdict) {
    case 'true':
      return 100;
    case 'mostly-true':
      return 80;
    case 'mixed':
      return 55;
    case 'mostly-false':
      return 30;
    case 'false':
      return 10;
    default:
      return 40;
  }
}

export async function getTranscript(url: string) {
  return fetchTranscriptFromUrl(url);
}

export async function getClaimsFromTranscript(transcript: string): Promise<ExtractedClaim[]> {
  return extractClaims(transcript);
}

export async function factCheckSingleClaim(claim: ExtractedClaim, index: number): Promise<Claim> {
  const query = `${claim.text} health evidence`; // Bias search toward evidence-oriented pages
  const searchResults = await braveSearch(query, 5);

  const baseSources: Source[] = searchResults.slice(0, 5).map((item) => ({
    title: item.title,
    url: item.url,
    snippet: item.description,
    supports: false
  }));

  const decision = await evaluateClaimWithSources(claim.text, baseSources);
  const supportMap = new Map(decision.sourceAssessments.map((entry) => [entry.url, entry.supports]));

  const sources = baseSources.map((source) => ({
    ...source,
    supports: supportMap.get(source.url) ?? false
  }));

  return {
    id: `claim-${index + 1}`,
    text: claim.text,
    category: claim.category || 'General',
    timestamp: claim.timestamp,
    verdict: decision.verdict,
    confidence: decision.confidence,
    explanation: decision.explanation,
    sources
  };
}

export async function buildFinalResult(videoUrl: string, claims: Claim[]): Promise<AnalysisResult> {
  const meta = await fetchYouTubeMeta(videoUrl);

  const score =
    claims.length > 0
      ? Math.round(claims.reduce((acc, claim) => acc + verdictScore(claim.verdict), 0) / claims.length)
      : 0;

  const summary =
    claims.length > 0
      ? await summarizeOverall(claims.map((claim) => ({ verdict: claim.verdict, text: claim.text })))
      : 'No fact-checkable claims were detected in this video transcript.';

  return {
    videoTitle: meta.title,
    videoUrl,
    channelName: meta.author,
    totalClaims: claims.length,
    claims,
    overallScore: score,
    summary
  };
}

export async function processClaimsInBatches(
  extractedClaims: ExtractedClaim[],
  batchSize = 4,
  onClaimDone?: (claim: Claim, completed: number, total: number) => void
): Promise<Claim[]> {
  const claims: Claim[] = [];
  let completed = 0;

  for (let i = 0; i < extractedClaims.length; i += batchSize) {
    const batch = extractedClaims.slice(i, i + batchSize);

    const checked = await Promise.all(
      batch.map(async (claim, innerIdx) => {
        const checkedClaim = await factCheckSingleClaim(claim, i + innerIdx);
        completed += 1;
        onClaimDone?.(checkedClaim, completed, extractedClaims.length);
        return checkedClaim;
      })
    );

    claims.push(...checked);
  }

  return claims;
}
