import type { Verdict } from '@/types/factcheck';

const labelMap: Record<Verdict, string> = {
  true: 'True',
  'mostly-true': 'Mostly True',
  mixed: 'Mixed',
  'mostly-false': 'Mostly False',
  false: 'False',
  unverifiable: 'Unverifiable'
};

const styleMap: Record<Verdict, string> = {
  true: 'bg-emerald-600 text-white',
  'mostly-true': 'bg-green-500 text-white',
  mixed: 'bg-amber-500 text-black',
  'mostly-false': 'bg-orange-500 text-white',
  false: 'bg-red-600 text-white',
  unverifiable: 'bg-zinc-500 text-white'
};

export function VerdictBadge({ verdict }: { verdict: Verdict }) {
  return <span className={`rounded-full px-3 py-1 text-xs font-semibold ${styleMap[verdict]}`}>{labelMap[verdict]}</span>;
}
