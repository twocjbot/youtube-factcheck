import { NextResponse } from 'next/server';
import { getClaimsFromTranscript } from '@/lib/factcheck';

export async function POST(request: Request) {
  try {
    const { transcript } = (await request.json()) as { transcript?: string };

    if (!transcript) {
      return NextResponse.json({ error: 'transcript is required.' }, { status: 400 });
    }

    const claims = await getClaimsFromTranscript(transcript);
    return NextResponse.json({ claims, totalClaims: claims.length });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Claim analysis failed.' },
      { status: 500 }
    );
  }
}
