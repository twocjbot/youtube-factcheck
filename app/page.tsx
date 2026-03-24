'use client';

import { useEffect, useMemo, useState } from 'react';
import { ClaimCard } from '@/components/claim-card';
import { StatsBar } from '@/components/stats-bar';
import type { AnalysisResult, Claim, PipelineEvent } from '@/types/factcheck';

const RECENT_KEY = 'yt-factcheck-recent-v1';

type Stage = 'idle' | 'running' | 'done' | 'error';

function extractVideoId(url: string): string | null {
  try {
    const parsed = new URL(url);
    if (parsed.hostname === 'youtu.be') return parsed.pathname.slice(1);
    if (parsed.pathname === '/watch') return parsed.searchParams.get('v');
    if (parsed.pathname.startsWith('/shorts/')) return parsed.pathname.split('/')[2] ?? null;
  } catch {
    return null;
  }
  return null;
}

function getVerdictDistribution(claims: Claim[]) {
  return claims.reduce<Record<string, number>>((acc, claim) => {
    acc[claim.verdict] = (acc[claim.verdict] ?? 0) + 1;
    return acc;
  }, {});
}

function getCategoryBreakdown(claims: Claim[]) {
  return claims.reduce<Record<string, { trueish: number; falseish: number; mixed: number; total: number }>>(
    (acc, claim) => {
      const bucket = (acc[claim.category] ??= { trueish: 0, falseish: 0, mixed: 0, total: 0 });
      bucket.total += 1;

      if (claim.verdict === 'true' || claim.verdict === 'mostly-true') {
        bucket.trueish += 1;
      } else if (claim.verdict === 'false' || claim.verdict === 'mostly-false') {
        bucket.falseish += 1;
      } else {
        bucket.mixed += 1;
      }

      return acc;
    },
    {}
  );
}

export default function HomePage() {
  const [videoUrl, setVideoUrl] = useState('');
  const [stage, setStage] = useState<Stage>('idle');
  const [statusMessage, setStatusMessage] = useState('Paste a YouTube URL to begin.');
  const [claims, setClaims] = useState<Claim[]>([]);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [recent, setRecent] = useState<AnalysisResult[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const raw = localStorage.getItem(RECENT_KEY);
    if (!raw) return;

    try {
      const parsed = JSON.parse(raw) as AnalysisResult[];
      setRecent(parsed.slice(0, 5));
    } catch {
      setRecent([]);
    }
  }, []);

  const checkedCount = useMemo(() => claims.filter((claim) => claim.confidence > 0).length, [claims]);
  const progress = claims.length ? Math.round((checkedCount / claims.length) * 100) : 0;

  const verdictDistribution = useMemo(() => getVerdictDistribution(claims), [claims]);
  const categoryBreakdown = useMemo(() => getCategoryBreakdown(claims), [claims]);

  async function runPipeline() {
    setStage('running');
    setError(null);
    setResult(null);
    setClaims([]);
    setStatusMessage('Initializing analysis...');

    try {
      const response = await fetch('/api/pipeline', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ videoUrl })
      });

      if (!response.ok || !response.body) {
        throw new Error(`Pipeline request failed (${response.status}).`);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const chunks = buffer.split('\n\n');
        buffer = chunks.pop() ?? '';

        for (const chunk of chunks) {
          const line = chunk.split('\n').find((entry) => entry.startsWith('data: '));
          if (!line) continue;

          const data = line.slice(6).trim();
          if (!data) continue;

          const event = JSON.parse(data) as PipelineEvent;

          if (event.message) {
            setStatusMessage(event.message);
          }

          if (event.type === 'claims-extracted' && event.claims) {
            setClaims(event.claims);
          }

          if (event.type === 'claim-updated' && event.claim) {
            setClaims((prev) => prev.map((claim) => (claim.id === event.claim?.id ? event.claim : claim)));
          }

          if (event.type === 'complete' && event.result) {
            setResult(event.result);
            setClaims(event.result.claims);
            setStage('done');

            setRecent((prev) => {
              const next = [event.result!, ...prev.filter((item) => item.videoUrl !== event.result?.videoUrl)].slice(0, 5);
              localStorage.setItem(RECENT_KEY, JSON.stringify(next));
              return next;
            });
          }

          if (event.type === 'error') {
            throw new Error(event.message || 'Pipeline error');
          }
        }
      }

      setStage((current) => (current === 'running' ? 'done' : current));
    } catch (pipelineError) {
      setStage('error');
      setError(pipelineError instanceof Error ? pipelineError.message : 'Unexpected error');
    }
  }

  const thumbId = extractVideoId(result?.videoUrl || videoUrl);
  const thumbnail = thumbId ? `https://i.ytimg.com/vi/${thumbId}/hqdefault.jpg` : null;

  return (
    <main className="mx-auto max-w-6xl px-6 py-10">
      <header className="mb-8">
        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-moss">YouTube Fact-Checker</p>
        <h1 className="mt-2 text-4xl font-black leading-tight text-ink">Health & Nutrition Claim Scanner</h1>
        <p className="mt-3 max-w-3xl text-black/70">
          Paste a YouTube URL and run transcript extraction, claim detection, and source-backed fact-checking with progressive updates.
        </p>
      </header>

      <section className="mb-8 rounded-2xl border border-black/10 bg-white/70 p-5 backdrop-blur">
        <label htmlFor="video-url" className="mb-2 block text-sm font-semibold">
          YouTube URL
        </label>
        <div className="flex flex-col gap-3 md:flex-row">
          <input
            id="video-url"
            type="url"
            placeholder="https://www.youtube.com/watch?v=..."
            value={videoUrl}
            onChange={(event) => setVideoUrl(event.target.value)}
            className="flex-1 rounded-xl border border-black/15 bg-white px-4 py-3 outline-none ring-moss focus:ring-2"
          />
          <button
            type="button"
            disabled={stage === 'running' || !videoUrl.trim()}
            onClick={runPipeline}
            className="rounded-xl bg-moss px-5 py-3 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
          >
            {stage === 'running' ? 'Analyzing...' : 'Analyze Video'}
          </button>
        </div>
        <p className="mt-3 text-sm text-black/70">{statusMessage}</p>

        {stage === 'running' ? (
          <div className="mt-4 h-3 overflow-hidden rounded-full bg-black/10">
            <div className="progress-stripes h-full bg-moss transition-all duration-500" style={{ width: `${progress}%` }} />
          </div>
        ) : null}

        {error ? <p className="mt-3 rounded-lg bg-red-100 p-3 text-sm text-red-800">{error}</p> : null}
      </section>

      {claims.length > 0 ? (
        <section className="mb-8 space-y-4">
          <h2 className="text-2xl font-bold">Live Analysis</h2>
          <StatsBar claims={claims} />
        </section>
      ) : null}

      {result ? (
        <section className="mb-8 space-y-5">
          <div className="rounded-2xl border border-black/10 bg-white/80 p-5">
            <div className="grid gap-4 md:grid-cols-[1fr_auto] md:items-center">
              <div>
                <p className="text-xs uppercase tracking-wide text-black/55">Analyzed Video</p>
                <h2 className="text-2xl font-bold">{result.videoTitle}</h2>
                <p className="text-sm text-black/70">{result.channelName}</p>
                <p className="mt-3 text-sm text-black/85">{result.summary}</p>
              </div>
              <div className="text-center">
                <p className="text-xs uppercase tracking-wide text-black/55">Credibility Score</p>
                <p className="text-5xl font-black text-moss">{result.overallScore}</p>
              </div>
            </div>
            {thumbnail ? <img src={thumbnail} alt="Video thumbnail" className="mt-4 w-full max-w-xl rounded-xl border border-black/10" /> : null}
          </div>

          <div className="rounded-2xl border border-black/10 bg-white/80 p-5">
            <p className="mb-2 text-xs uppercase tracking-wide text-black/55">Verdict Breakdown</p>
            <div className="flex flex-wrap gap-2 text-sm">
              {Object.entries(verdictDistribution).map(([verdict, count]) => (
                <span key={verdict} className="rounded-full border border-black/15 px-3 py-1">
                  {verdict}: {count}
                </span>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-black/10 bg-white/80 p-5">
            <p className="mb-3 text-xs uppercase tracking-wide text-black/55">Category Breakdown</p>
            <div className="grid gap-2 md:grid-cols-2">
              {Object.entries(categoryBreakdown).map(([category, stats]) => (
                <div key={category} className="rounded-lg border border-black/10 p-3 text-sm">
                  <p className="font-semibold">{category}</p>
                  <p className="text-black/75">
                    True-ish: {stats.trueish} | False-ish: {stats.falseish} | Mixed/Unverifiable: {stats.mixed}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {claims.length > 0 ? (
        <section className="mb-8">
          <h2 className="mb-3 text-2xl font-bold">Claims</h2>
          <div className="grid gap-3 md:grid-cols-2">
            {claims.map((claim) => (
              <ClaimCard key={claim.id} claim={claim} />
            ))}
          </div>
        </section>
      ) : null}

      {recent.length > 0 ? (
        <section>
          <h2 className="mb-3 text-2xl font-bold">Recent Analyses</h2>
          <div className="space-y-2">
            {recent.map((item) => (
              <div key={item.videoUrl} className="rounded-xl border border-black/10 bg-white/70 p-3">
                <p className="font-semibold">{item.videoTitle}</p>
                <p className="text-sm text-black/70">
                  {item.channelName} • Score {item.overallScore} • {item.totalClaims} claims
                </p>
              </div>
            ))}
          </div>
        </section>
      ) : null}
    </main>
  );
}
