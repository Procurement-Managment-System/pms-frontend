import type { IconType } from 'react-icons';

const tones = {
  purple: '',
  green: 'green',
  gold: 'yellow',
  pink: 'lavender',
} as const;

interface Props {
  title: string;
  value: number | string;
  icon: IconType;
  tone: keyof typeof tones;
}

export default function StatCard({ title, value, icon: Icon, tone }: Props) {
  return (
    <div className={`metric-card ${tones[tone]}`}>
      <span>{title}</span>
      <strong>{value}</strong>
      <Icon size={18} aria-hidden="true" />
    </div>
  );
}
