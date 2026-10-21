import { useState } from 'react';
import { LuChevronLeft, LuChevronRight } from 'react-icons/lu';

export default function MiniCalendar() {
  const [today] = useState(() => new Date());
  const [cursor, setCursor] = useState(
    () => new Date(today.getFullYear(), today.getMonth(), 1),
  );
  const first = cursor.getDay();
  const days = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0).getDate();
  const cells = [...Array(first).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
  const shift = (n: number) => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + n, 1));
  const isToday = (d: number) =>
    d === today.getDate() && cursor.getMonth() === today.getMonth() && cursor.getFullYear() === today.getFullYear();

  return (
    <div className="w-full max-w-xs rounded-xl bg-[#1d2350] p-4 text-sm text-slate-200">
      <div className="mb-3 flex items-center justify-between">
        <button aria-label="Previous month" onClick={() => shift(-1)}><LuChevronLeft size={18} /></button>
        <span className="font-medium">{cursor.toLocaleString('en-GB', { month: 'long', year: 'numeric' })}</span>
        <button aria-label="Next month" onClick={() => shift(1)}><LuChevronRight size={18} /></button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-xs text-slate-400">
        {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => <span key={i}>{d}</span>)}
        {cells.map((d, i) => (
          <span key={i} className={`grid h-8 place-items-center rounded-full ${d && isToday(d) ? 'bg-purple-600 text-white' : 'text-slate-200'}`}>
            {d}
          </span>
        ))}
      </div>
    </div>
  );
}
