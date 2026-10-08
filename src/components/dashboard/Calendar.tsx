import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export function Calendar() {
  const [monthOffset, setMonthOffset] = useState(0);
  const today = new Date(new Date().toLocaleString('en-US', { timeZone: 'Africa/Kampala' }));
  const [selectedDate, setSelectedDate] = useState(
    () => `${today.getFullYear()}-${today.getMonth()}-${today.getDate()}`,
  );
  const calendarDate = new Date(today.getFullYear(), today.getMonth() + monthOffset, 1);
  const days = new Date(calendarDate.getFullYear(), calendarDate.getMonth() + 1, 0).getDate();
  // Convert Sunday-first JavaScript dates into Monday-first calendar columns.
  const blankDays = (calendarDate.getDay() + 6) % 7;

  return (
    <section className="card min-h-[320px]">
      <div className="card-heading">
        <h2>{calendarDate.toLocaleDateString('en', { month: 'long', year: 'numeric' })}</h2>
        <div className="calendar-controls">
          <button aria-label="Previous month" onClick={() => setMonthOffset(monthOffset - 1)}>
            <ChevronLeft size={15} />
          </button>
          {
            <button aria-label="Next month" onClick={() => setMonthOffset(monthOffset + 1)}>
              <ChevronRight size={15} />
            </button>
          }
        </div>
      </div>
      <div className="calendar-grid">
        {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
          <span className="weekday" key={`w${i}`}>
            {d}
          </span>
        ))}
        {Array.from({ length: blankDays }, (_, i) => (
          <span key={`b${i}`} />
        ))}
        {Array.from({ length: days }, (_, i) => (
          <button
            className={
              selectedDate === `${calendarDate.getFullYear()}-${calendarDate.getMonth()}-${i + 1}`
                ? 'chosen-day'
                : ''
            }
            onClick={() =>
              setSelectedDate(`${calendarDate.getFullYear()}-${calendarDate.getMonth()}-${i + 1}`)
            }
            key={i}
          >
            {i + 1}
          </button>
        ))}
      </div>
    </section>
  );
}
