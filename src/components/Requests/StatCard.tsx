import type { IconType } from 'react-icons';

const tones = {
  purple: 'bg-purple-500/15 text-purple-400',
  green: 'bg-emerald-500/15 text-emerald-400',
  gold: 'bg-amber-500/15 text-amber-400',
  pink: 'bg-rose-500/15 text-rose-400',
} as const;

interface Props { title: string; value: number; icon: IconType; tone: keyof typeof tones }

export default function StatCard({ title, value, icon: Icon, tone }: Props) {
  return (
    <div className="flex items-center justify-between rounded-xl border border-white/5 bg-[#161b3d] p-5">
      <div>
        <p className="text-sm text-slate-400">{title}</p>
        <p className="mt-1 text-3xl font-semibold text-white">{value}</p>
      </div>
      <span className={`grid h-12 w-12 place-items-center rounded-full ${tones[tone]}`}>
        <Icon size={22} aria-hidden />
      </span>
    </div>
  );
}
