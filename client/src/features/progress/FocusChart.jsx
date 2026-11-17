import { useEffect, useRef, useState } from 'react';
import { fromDayKey } from '../../utils/dates';
import { formatMinutes } from '../../utils/tasks';
import { minuteTick, niceMinuteScale } from './chartScale';

const HEIGHT = 220;
const PAD = { top: 22, right: 8, bottom: 28, left: 52 };
const MAX_BAR = 24; // thin marks: never fill the slot

/** Width of an element, kept up to date as the layout changes. */
function useWidth(ref) {
  const [width, setWidth] = useState(640);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref]);
  return width;
}

/** Column with a 4px rounded top and a square base on the baseline. */
function columnPath(x, y, w, h) {
  const r = Math.min(4, w / 2, h);
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
}

const dayLabel = (key, opts) => fromDayKey(key).toLocaleDateString(undefined, opts);

/**
 * Daily focus minutes (SSS-10). One series, so no legend: the panel title
 * names it. Each column is a hover/focus target with a tooltip; the busiest
 * day carries a direct label; the same numbers are available as a table.
 */
export default function FocusChart({ daily }) {
  const wrapRef = useRef(null);
  const width = useWidth(wrapRef);
  const [active, setActive] = useState(null); // index of hovered/focused column

  const { max, ticks } = niceMinuteScale(Math.max(...daily.map((d) => d.minutes), 0));
  const plotW = Math.max(100, width - PAD.left - PAD.right);
  const plotH = HEIGHT - PAD.top - PAD.bottom;
  const band = plotW / daily.length;
  const barW = Math.min(MAX_BAR, band * 0.6);
  const y = (v) => PAD.top + plotH - (v / max) * plotH;
  const peak = daily.reduce(
    (best, d, i) => (d.minutes > (daily[best]?.minutes ?? -1) ? i : best),
    -1
  );
  const labelEvery = band < 34 ? 2 : 1;
  const activeDay = active === null ? null : daily[active];

  return (
    <div className="chart" ref={wrapRef}>
      <svg
        width={width}
        height={HEIGHT}
        role="img"
        aria-label={`Focus minutes per day for the last ${daily.length} days. See the table below for values.`}
      >
        {ticks.map((t) => (
          <g key={t}>
            <line x1={PAD.left} x2={PAD.left + plotW} y1={y(t)} y2={y(t)} className="chart-grid" />
            <text
              x={PAD.left - 8}
              y={y(t)}
              className="chart-tick"
              textAnchor="end"
              dominantBaseline="middle"
            >
              {minuteTick(t)}
            </text>
          </g>
        ))}

        {daily.map((d, i) => {
          const cx = PAD.left + band * i + band / 2;
          const h = (d.minutes / max) * plotH;
          const isToday = i === daily.length - 1;
          return (
            <g
              key={d.date}
              className={`chart-col ${active === i ? 'is-active' : ''}`}
              tabIndex={0}
              role="img"
              aria-label={`${dayLabel(d.date, { weekday: 'long', month: 'long', day: 'numeric' })}: ${formatMinutes(d.minutes)}`}
              onPointerEnter={() => setActive(i)}
              onPointerLeave={() => setActive(null)}
              onFocus={() => setActive(i)}
              onBlur={() => setActive(null)}
            >
              {/* Hit target: the whole band, not just the painted column */}
              <rect x={cx - band / 2} y={PAD.top} width={band} height={plotH} fill="transparent" />
              {d.minutes > 0 && (
                <path d={columnPath(cx - barW / 2, y(d.minutes), barW, h)} className="chart-bar" />
              )}
              {i === peak && d.minutes > 0 && (
                <text x={cx} y={y(d.minutes) - 7} className="chart-value" textAnchor="middle">
                  {formatMinutes(d.minutes)}
                </text>
              )}
              {(i % labelEvery === (daily.length - 1) % labelEvery || isToday) && (
                <text
                  x={cx}
                  y={HEIGHT - 8}
                  className={`chart-tick ${isToday ? 'is-today' : ''}`}
                  textAnchor="middle"
                >
                  {isToday ? 'Today' : dayLabel(d.date, { month: 'numeric', day: 'numeric' })}
                </text>
              )}
            </g>
          );
        })}
        <line x1={PAD.left} x2={PAD.left + plotW} y1={y(0)} y2={y(0)} className="chart-axis" />
      </svg>

      {activeDay && (
        <div
          className="chart-tooltip"
          role="presentation"
          style={{
            left: Math.min(Math.max(PAD.left + band * active + band / 2, 70), width - 70),
            top: Math.max(4, y(activeDay.minutes) - 64),
          }}
        >
          <strong>{formatMinutes(activeDay.minutes)}</strong>
          <span>
            {dayLabel(activeDay.date, { weekday: 'short', month: 'short', day: 'numeric' })}
          </span>
          {activeDay.tasksCompleted > 0 && (
            <span>
              {activeDay.tasksCompleted} task{activeDay.tasksCompleted === 1 ? '' : 's'} completed
            </span>
          )}
        </div>
      )}

      <details className="chart-table">
        <summary>Show as table</summary>
        <table>
          <thead>
            <tr>
              <th scope="col">Day</th>
              <th scope="col">Focus</th>
              <th scope="col">Tasks completed</th>
            </tr>
          </thead>
          <tbody>
            {daily.map((d) => (
              <tr key={d.date}>
                <th scope="row">
                  {dayLabel(d.date, { weekday: 'short', month: 'short', day: 'numeric' })}
                </th>
                <td>{formatMinutes(d.minutes)}</td>
                <td>{d.tasksCompleted}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}
