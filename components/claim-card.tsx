'use client';

import { useState } from 'react';
import type { Claim } from '@/types/factcheck';
import { VerdictBadge } from '@/components/verdict-badge';

function confidenceColor(confidence: number): string {
  if (confidence >= 80) return 'bg-emerald-600';
  if (confidence >= 60) return 'bg-green-500';
  if (confidence >= 40) return 'bg-amber-500';
  if (confidence >= 20) return 'bg-orange-500';
  return 'bg-red-500';
}

export function ClaimCard({ claim }: { claim: Claim }) {
  const [expanded, setExpanded] = useState(false);

  return (
    <article className="rounded-2xl border border-black/10 bg-white/80 p-4 shadow-sm backdrop-blur">
      <div className="mb-3 flex items-start justify-between gap-2">
        <div>
          <p className="text-sm uppercase tracking-wide text-black/55">{claim.category}</p>
          <h3 className="mt-1 text-base font-semibold leading-snug">{claim.text}</h3>
          {claim.timestamp ? <p className="mt-1 text-xs text-black/60">Timestamp: {claim.timestamp}</p> : null}
        </div>
        <VerdictBadge verdict={claim.verdict} />
      </div>

      <div className="mb-3">
        <div className="mb-1 flex items-center justify-between text-xs text-black/70">
          <span>Confidence</span>
          <span>{claim.confidence}%</span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-black/10">
          <div
            className={`h-full ${confidenceColor(claim.confidence)} transition-all duration-500`}
            style={{ width: `${claim.confidence}%` }}
          />
        </div>
      </div>

      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        className="text-sm font-medium text-moss hover:underline"
      >
        {expanded ? 'Hide details' : 'Show details'}
      </button>

      {expanded ? (
        <div className="mt-3 space-y-3">
          <p className="text-sm leading-relaxed text-black/85">{claim.explanation}</p>
          <div>
            <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-black/60">Sources</p>
            <ul className="space-y-2">
              {claim.sources.length === 0 ? (
                <li className="text-sm text-black/60">No sources returned.</li>
              ) : (
                claim.sources.map((source) => (
                  <li key={source.url} className="rounded-lg border border-black/10 p-2">
                    <a href={source.url} target="_blank" rel="noreferrer" className="text-sm font-semibold text-moss hover:underline">
                      {source.title}
                    </a>
                    <p className="mt-1 text-xs text-black/75">{source.snippet || 'No snippet provided.'}</p>
                    <p className={`mt-1 text-xs font-semibold ${source.supports ? 'text-emerald-700' : 'text-red-700'}`}>
                      {source.supports ? 'Supports claim' : 'Contradicts or does not support'}
                    </p>
                  </li>
                ))
              )}
            </ul>
          </div>
        </div>
      ) : null}
    </article>
  );
}
