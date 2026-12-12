// Lightweight SVG charts (no chart library): trend line and correlation heat-map.
import { rupees } from '../lib/format';

export function LineChart({ points, label, height = 220 }: { points: { date: string; value: number }[]; label: string; height?: number }) {
  const w = 720, h = height, pad = { l: 64, r: 16, t: 16, b: 32 };
  if (points.length < 2) return null;
  const vals = points.map((p) => p.value);
  let min = Math.min(...vals), max = Math.max(...vals);
  if (min === max) { min -= 1; max += 1; }
  const span = max - min; min -= span * 0.1; max += span * 0.1;
  const x = (i: number) => pad.l + (i / (points.length - 1)) * (w - pad.l - pad.r);
  const y = (v: number) => pad.t + (1 - (v - min) / (max - min)) * (h - pad.t - pad.b);
  const d = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join(' ');
  const area = `${d} L${x(points.length - 1)},${h - pad.b} L${x(0)},${h - pad.b} Z`;
  const ticks = [0, 0.5, 1].map((f) => min + f * (max - min));
  const xt = [0, Math.floor((points.length - 1) / 2), points.length - 1];
  const last = points[points.length - 1];
  return (
    <svg className="chart" viewBox={`0 0 ${w} ${h}`} role="img" aria-label={`${label}: ${rupees(points[0].value)} → ${rupees(last.value)}`}>
      <defs><linearGradient id="lg" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#3F6B34" stopOpacity=".25" /><stop offset="1" stopColor="#3F6B34" stopOpacity="0" /></linearGradient></defs>
      {ticks.map((v) => <g key={v}><line x1={pad.l} x2={w - pad.r} y1={y(v)} y2={y(v)} stroke="#EADBBC" strokeDasharray="3 4" /><text x={pad.l - 8} y={y(v) + 4} textAnchor="end">{rupees(v)}</text></g>)}
      {xt.map((i) => <text key={i} x={x(i)} y={h - 10} textAnchor={i === 0 ? 'start' : i === points.length - 1 ? 'end' : 'middle'}>{points[i].date.slice(5)}</text>)}
      <path d={area} fill="url(#lg)" />
      <path d={d} fill="none" stroke="#2F5A2A" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={x(points.length - 1)} cy={y(last.value)} r="4.5" fill="#C8502A" />
    </svg>
  );
}

/** Diverging colour: green = moves together, saffron = opposite, cream = unrelated. */
export function corrColor(r: number | null): string {
  if (r === null || Number.isNaN(r)) return '#F5ECD9';
  const a = Math.min(1, Math.abs(r));
  return r >= 0 ? `rgba(47, 90, 42, ${0.12 + a * 0.75})` : `rgba(200, 80, 42, ${0.12 + a * 0.75})`;
}

export function Heatmap({ labels, matrix, caption }: { labels: string[]; matrix: (number | null)[][]; caption: string }) {
  return (
    <div className="table-wrap">
      <table className="table heat">
        <caption className="sr-only">{caption}</caption>
        <thead><tr><th scope="col"><span className="sr-only">Mandi</span></th>{labels.map((l) => <th key={l} scope="col" className="xs">{l}</th>)}</tr></thead>
        <tbody>
          {labels.map((row, i) => (
            <tr key={row}>
              <th scope="row" className="xs">{row}</th>
              {matrix[i].map((r, j) => (
                <td key={j} style={{ background: corrColor(r), color: r !== null && Math.abs(r) > 0.6 ? '#fff' : undefined }}>
                  {r === null ? '–' : r.toFixed(2)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
