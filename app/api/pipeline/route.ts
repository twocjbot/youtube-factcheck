import { buildFinalResult, getClaimsFromTranscript, getTranscript, processClaimsInBatches } from '@/lib/factcheck';
import type { Claim, PipelineEvent } from '@/types/factcheck';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

function sseEvent(data: PipelineEvent): string {
  return `data: ${JSON.stringify(data)}\n\n`;
}

export async function POST(request: Request) {
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const push = (event: PipelineEvent) => controller.enqueue(encoder.encode(sseEvent(event)));

      try {
        const { videoUrl } = (await request.json()) as { videoUrl?: string };

        if (!videoUrl) {
          push({ type: 'error', message: 'videoUrl is required.' });
          controller.close();
          return;
        }

        push({ type: 'status', message: 'Extracting transcript...' });
        const { transcript } = await getTranscript(videoUrl);
        push({ type: 'transcript', transcript, message: 'Transcript extracted.' });

        push({ type: 'status', message: 'Analyzing claims...' });
        const extractedClaims = await getClaimsFromTranscript(transcript);

        const draftClaims: Claim[] = extractedClaims.map((claim, index) => ({
          id: `claim-${index + 1}`,
          text: claim.text,
          category: claim.category || 'General',
          timestamp: claim.timestamp,
          verdict: 'unverifiable',
          confidence: 0,
          explanation: 'Pending fact-check...',
          sources: []
        }));

        push({
          type: 'claims-extracted',
          claims: draftClaims,
          message: `Extracted ${extractedClaims.length} claims.`
        });

        if (extractedClaims.length === 0) {
          const result = await buildFinalResult(videoUrl, []);
          push({ type: 'complete', result });
          controller.close();
          return;
        }

        push({ type: 'status', message: 'Fact-checking claims...' });

        const checkedClaims = await processClaimsInBatches(extractedClaims, 4, (claim, completed, total) => {
          push({
            type: 'claim-updated',
            claim,
            message: `Fact-checked ${completed}/${total}`
          });
        });

        const result = await buildFinalResult(videoUrl, checkedClaims);
        push({ type: 'complete', result, message: 'Analysis complete.' });
      } catch (error) {
        push({
          type: 'error',
          message: error instanceof Error ? error.message : 'Unexpected pipeline failure.'
        });
      } finally {
        controller.close();
      }
    }
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      Connection: 'keep-alive',
      'Cache-Control': 'no-cache, no-transform'
    }
  });
}
