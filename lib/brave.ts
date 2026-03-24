export interface BraveResult {
  title: string;
  url: string;
  description: string;
}

const BRAVE_ENDPOINT = 'https://api.search.brave.com/res/v1/web/search';

export async function braveSearch(query: string, count = 5): Promise<BraveResult[]> {
  const apiKey = process.env.BRAVE_API_KEY;
  if (!apiKey) {
    throw new Error('Missing BRAVE_API_KEY environment variable.');
  }

  const url = `${BRAVE_ENDPOINT}?q=${encodeURIComponent(query)}&count=${count}`;
  const response = await fetch(url, {
    headers: {
      Accept: 'application/json',
      'X-Subscription-Token': apiKey
    },
    cache: 'no-store'
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Brave search failed (${response.status}): ${body}`);
  }

  const data = (await response.json()) as {
    web?: { results?: Array<{ title?: string; url?: string; description?: string }> };
  };

  const results = data.web?.results ?? [];
  return results
    .filter((item) => item.url && item.title)
    .map((item) => ({
      title: item.title ?? 'Untitled',
      url: item.url ?? '',
      description: item.description ?? ''
    }));
}
