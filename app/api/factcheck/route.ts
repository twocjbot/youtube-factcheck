import { NextResponse } from 'next/server';
import { factCheckSingleClaim } from '@/lib/factcheck';
import type { ExtractedClaim } from '@/types/factcheck';

export async function POST(request: Request) {
  try {
    const { claim, index = 0 } = (await request.json()) as { claim?: ExtractedClaim; index?: number };

    if (!claim?.text) {
      return NextResponse.json({ error: 'claim.text is required.' }, { status: 400 });
    }

    const result = await factCheckSingleClaim(claim, index);
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Fact-check failed.' },
      { status: 500 }
    );
  }
}
