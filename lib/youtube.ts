import { YoutubeTranscript } from 'youtube-transcript';

export function extractYouTubeVideoId(url: string): string | null {
  try {
    const parsed = new URL(url.trim());

    if (parsed.hostname === 'youtu.be') {
      return parsed.pathname.replace('/', '') || null;
    }

    if (parsed.hostname.includes('youtube.com')) {
      if (parsed.pathname.startsWith('/shorts/')) {
        return parsed.pathname.split('/')[2] || null;
      }

      if (parsed.pathname === '/watch') {
        return parsed.searchParams.get('v');
      }

      if (parsed.pathname.startsWith('/embed/')) {
        return parsed.pathname.split('/')[2] || null;
      }
    }
  } catch {
    return null;
  }

  return null;
}

export function secondsToTimestamp(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);

  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }

  return `${minutes}:${String(secs).padStart(2, '0')}`;
}

export async function fetchTranscriptFromUrl(url: string) {
  const videoId = extractYouTubeVideoId(url);
  if (!videoId) {
    throw new Error('Invalid YouTube URL.');
  }

  const transcriptItems = await YoutubeTranscript.fetchTranscript(videoId);
  if (!transcriptItems.length) {
    throw new Error('No transcript available for this video.');
  }

  const transcript = transcriptItems.map((item) => item.text.trim()).join(' ').replace(/\s+/g, ' ').trim();

  return {
    videoId,
    transcript,
    timedTranscript: transcriptItems.map((item) => ({
      text: item.text,
      offset: item.offset,
      duration: item.duration,
      timestamp: secondsToTimestamp(item.offset)
    }))
  };
}

export async function fetchYouTubeMeta(videoUrl: string): Promise<{ title: string; author: string; thumbnail: string }> {
  try {
    const oembed = `https://www.youtube.com/oembed?url=${encodeURIComponent(videoUrl)}&format=json`;
    const response = await fetch(oembed, { cache: 'no-store' });
    if (!response.ok) {
      throw new Error('Metadata lookup failed');
    }

    const data = (await response.json()) as { title?: string; author_name?: string; thumbnail_url?: string };
    return {
      title: data.title ?? 'Unknown Title',
      author: data.author_name ?? 'Unknown Channel',
      thumbnail: data.thumbnail_url ?? ''
    };
  } catch {
    return {
      title: 'Unknown Title',
      author: 'Unknown Channel',
      thumbnail: ''
    };
  }
}
