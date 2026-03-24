import type { Claim } from '@/types/factcheck';

export function StatsBar({ claims }: { claims: Claim[] }) {
  const checked = claims.filter((claim) => claim.confidence > 0).length;
  const verifiedRate = claims.length ? Math.round((checked / claims.length) * 100) : 0;
  const falseCount = claims.filter((claim) => claim.verdict === 'false' || claim.verdict === 'mostly-false').length;

  return (
    <div className="grid gap-3 md:grid-cols-3">
      <div className="rounded-xl border border-black/10 bg-white/80 p-3">
        <p className="text-xs uppercase text-black/55">Total Claims</p>
        <p className="text-2xl font-semibold">{claims.length}</p>
      </div>
      <div className="rounded-xl border border-black/10 bg-white/80 p-3">
        <p className="text-xs uppercase text-black/55">Fact-Checked</p>
        <p className="text-2xl font-semibold">{verifiedRate}%</p>
      </div>
      <div className="rounded-xl border border-black/10 bg-white/80 p-3">
        <p className="text-xs uppercase text-black/55">False / Mostly False</p>
        <p className="text-2xl font-semibold text-ember">{falseCount}</p>
      </div>
    </div>
  );
}
