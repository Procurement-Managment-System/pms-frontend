import { useEffect, useRef, useState } from 'react';
import { Card } from '../ui/Card.tsx';
import { LuChevronLeft, LuChevronRight } from 'react-icons/lu';

export function Calendar() {
  const [monthOffset, setMonthOffset] = useState(0);
  const [today] = useState(
    () => new Date(new Date().toLocaleString('en-US', { timeZone: 'Africa/Kampala' })),
  );
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const selectionTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(selectionTimer.current), []);

  function selectDate(date: string) {
    clearTimeout(selectionTimer.current);
    setSelectedDate(date);
    selectionTimer.current = setTimeout(() => setSelectedDate(null), 2 * 60 * 1000);
  }
  const calendarDate = new Date(today.getFullYear(), today.getMonth() + monthOffset, 1);
  const days = new Date(calendarDate.getFullYear(), calendarDate.getMonth() + 1, 0).getDate();
  const blankDays = calendarDate.getDay();
  const previousMonthDays = new Date(
    calendarDate.getFullYear(),
    calendarDate.getMonth(),
    0,
  ).getDate();
  const trailingDays = (7 - ((blankDays + days) % 7)) % 7;

  return (
    <Card
      className="calendar-card"
      title={calendarDate.toLocaleDateString('en', { month: 'long', year: 'numeric' })}
      action={
        <div className="calendar-controls">
          <button aria-label="Previous month" onClick={() => setMonthOffset(monthOffset - 1)}>
            <LuChevronLeft size={16} />
          </button>
          {
            <button aria-label="Next month" onClick={() => setMonthOffset(monthOffset + 1)}>
              <LuChevronRight size={16} />
            </button>
          }
        </div>
      }
    >
      <div className="calendar-grid">
        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d, i) => (
          <span className="weekday" key={`w${i}`}>
            {d}
          </span>
        ))}
        {Array.from({ length: blankDays }, (_, i) => (
          <span className="calendar-outside" key={`b${i}`}>
            {previousMonthDays - blankDays + i + 1}
          </span>
        ))}
        {Array.from({ length: days }, (_, i) => (
          <button
            aria-label={new Date(
              calendarDate.getFullYear(),
              calendarDate.getMonth(),
              i + 1,
            ).toLocaleDateString('en', { dateStyle: 'full' })}
            aria-pressed={
              selectedDate === `${calendarDate.getFullYear()}-${calendarDate.getMonth()}-${i + 1}`
            }
            aria-current={
              calendarDate.getFullYear() === today.getFullYear() &&
              calendarDate.getMonth() === today.getMonth() && i + 1 === today.getDate()
                ? 'date' : undefined
            }
            className={[
              calendarDate.getFullYear() === today.getFullYear() &&
              calendarDate.getMonth() === today.getMonth() && i + 1 === today.getDate()
                ? 'current-day' : '',
              selectedDate === `${calendarDate.getFullYear()}-${calendarDate.getMonth()}-${i + 1}`
                ? 'chosen-day' : '',
            ].filter(Boolean).join(' ')}
            onClick={() =>
              selectDate(`${calendarDate.getFullYear()}-${calendarDate.getMonth()}-${i + 1}`)
            }
            key={i}
          >
            {i + 1}
          </button>
        ))}
        {Array.from({ length: trailingDays }, (_, i) => (
          <span className="calendar-outside" key={`next${i}`}>
            {i + 1}
          </span>
        ))}
      </div>
    </Card>
  );
}
