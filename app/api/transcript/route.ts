import { NextResponse } from 'next/server';
import { getTranscript } from '@/lib/factcheck';

export async function POST(request: Request) {
  try {
    const { videoUrl } = (await request.json()) as { videoUrl?: string };

    if (!videoUrl) {
      return NextResponse.json({ error: 'videoUrl is required.' }, { status: 400 });
    }

    const transcriptData = await getTranscript(videoUrl);
    return NextResponse.json(transcriptData);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Transcript extraction failed.' },
      { status: 500 }
    );
  }
}
