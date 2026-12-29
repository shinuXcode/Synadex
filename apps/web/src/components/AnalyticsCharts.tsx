import { CHART_TYPES, type AnalyticsSnapshot, type ChartTypeId } from '@synadex/core';
import { StateEmpty } from '@synadex/ui';

const SERIES_COLORS = [
  'var(--sx-accent-primary)',
  'var(--sx-accent-secondary)',
  'var(--sx-status-success)',
  'var(--sx-status-warning)',
  'var(--sx-status-danger)',
  'var(--sx-status-info)'
];

export function AnalyticsChartRenderer({
  chartType,
  snapshot,
  showTable
}: {
  chartType: ChartTypeId;
  snapshot: AnalyticsSnapshot;
  showTable: boolean;
}) {
  const chartLabel = CHART_TYPES.find((c) => c.id === chartType)?.label ?? chartType;

  if (showTable) {
    if (chartType === 'subject-comparison' || chartType === 'radar') {
      return (
        <div style={{ overflowX: 'auto' }}>
          <table className="sx-table" aria-label={`${chartLabel} data table`}>
            <thead><tr><th>Subject</th><th>Accuracy %</th><th>Task %</th><th>Focus (min)</th><th>Open Mistakes</th></tr></thead>
            <tbody>
              {snapshot.subjectSeries.length === 0 ? (
                <tr><td colSpan={5}>No subject records yet.</td></tr>
              ) : snapshot.subjectSeries.map((s) => (
                <tr key={s.subject}>
                  <td>{s.subject}</td>
                  <td className="sx-tabular">{s.accuracyPct}%</td>
                  <td className="sx-tabular">{s.taskPct}%</td>
                  <td className="sx-tabular">{s.focusMin}</td>
                  <td className="sx-tabular">{s.mistakesOpen}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    }
    if (chartType === 'histogram') {
      return (
        <table className="sx-table" aria-label="Score histogram data table">
          <thead><tr><th>Range</th><th>Attempts</th></tr></thead>
          <tbody>{snapshot.histogramBins.map((b) => <tr key={b.label}><td>{b.label}</td><td className="sx-tabular">{b.count}</td></tr>)}</tbody>
        </table>
      );
    }
    return (
      <div style={{ overflowX: 'auto' }}>
        <table className="sx-table" aria-label={`${chartLabel} data table`}>
          <thead><tr><th>Metric</th><th>Value</th><th>Unit</th><th>Formula</th></tr></thead>
          <tbody>
            {snapshot.metrics.map((m) => (
              <tr key={m.id}>
                <td>{m.label}</td>
                <td className="sx-tabular sx-mono">{m.value}</td>
                <td className="sx-mono">{m.unit}</td>
                <td className="sx-mono" style={{ fontSize: '0.72rem', color: 'var(--sx-text-muted)' }}>{m.formula}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  // 1. Bar Chart
  if (chartType === 'bar') {
    const rows = snapshot.metrics.slice(0, 10);
    const maxVal = Math.max(10, ...rows.map((r) => r.value));
    return (
      <svg viewBox="0 0 760 230" style={{ width: '100%', height: 'auto' }} role="img" aria-label="Learning analytics bar chart">
        {rows.map((r, i) => {
          const h = Math.max(4, (r.value / maxVal) * 145);
          const x = 18 + i * 74;
          return (
            <g key={r.id}>
              <rect x={x} y={172 - h} width={44} height={h} rx={3} fill={SERIES_COLORS[i % 2]} fillOpacity={0.86} />
              <text x={x + 22} y={165 - h} textAnchor="middle" fill="var(--sx-text-primary)" fontSize="10" fontFamily="var(--sx-font-mono)">{r.value}</text>
              <text x={x + 22} y={194} textAnchor="middle" fill="var(--sx-text-muted)" fontSize="8.5" fontFamily="var(--sx-font-sans)">{r.label.split(' ')[0]}</text>
            </g>
          );
        })}
        <line x1="12" y1="173" x2="748" y2="173" stroke="var(--sx-border-subtle)" strokeWidth="1" />
      </svg>
    );
  }

  // 2. Line Chart
  if (chartType === 'line' || chartType === 'time-trend') {
    const pts = snapshot.trendPoints;
    if (pts.length === 0) {
      return <StateEmpty title="No trend points yet" description="Complete a mock test, task, or select an exam with subjects to populate this trend chart." />;
    }
    const maxV = Math.max(100, ...pts.map((p) => Math.max(p.value, p.secondary)));
    const w = 680;
    const h = 150;
    const ox = 40;
    const oy = 20;
    const toPt = (i: number, v: number) => {
      const x = pts.length === 1 ? ox + w / 2 : ox + (i / (pts.length - 1)) * w;
      const y = oy + h - (v / maxV) * h;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    };
    const line1 = pts.map((p, i) => toPt(i, p.value)).join(' ');
    const line2 = pts.map((p, i) => toPt(i, p.secondary)).join(' ');
    const area1 = `${ox},${oy + h} ${line1} ${pts.length === 1 ? ox + w / 2 : ox + w},${oy + h}`;
    return (
      <svg viewBox="0 0 760 220" style={{ width: '100%', height: 'auto' }} role="img" aria-label={chartType === 'line' ? 'Score and accuracy line chart' : 'Time-based area trend chart'}>
        {[0, 50, 100].map((tick) => {
          const y = oy + h - (tick / maxV) * h;
          return (
            <g key={tick}>
              <line x1={ox} y1={y} x2={ox + w} y2={y} stroke="var(--sx-border-hairline)" strokeDasharray="3 4" />
              <text x={ox - 6} y={y + 3} textAnchor="end" fill="var(--sx-text-muted)" fontSize="9" fontFamily="var(--sx-font-mono)">{tick}</text>
            </g>
          );
        })}
        {chartType === 'time-trend' && <polygon points={area1} fill="var(--sx-accent-primary)" fillOpacity={0.14} />}
        {pts.length > 1 && <polyline points={line1} fill="none" stroke="var(--sx-accent-primary)" strokeWidth="2.2" />}
        {pts.length > 1 && <polyline points={line2} fill="none" stroke="var(--sx-accent-secondary)" strokeWidth="1.6" strokeDasharray="4 3" />}
        {pts.map((p, i) => {
          const [cx, cy] = toPt(i, p.value).split(',').map(Number);
          return (
            <g key={`${p.label}-${i}`}>
              <circle cx={cx} cy={cy} r={3.5} fill="var(--sx-accent-primary)" />
              <text x={cx} y={196} textAnchor="middle" fill="var(--sx-text-muted)" fontSize="9" fontFamily="var(--sx-font-mono)">{p.label}</text>
            </g>
          );
        })}
        <text x={ox} y={214} fill="var(--sx-text-muted)" fontSize="9">Solid Brass: Primary % · Dashed Teal: Accuracy %</text>
      </svg>
    );
  }

  // 3. Pie / Donut Chart
  if (chartType === 'pie') {
    const slices = snapshot.subjectSeries.map((s, i) => ({
      label: s.subject,
      val: Math.max(0, s.focusMin + s.taskPct + s.accuracyPct),
      color: SERIES_COLORS[i % SERIES_COLORS.length]!
    })).filter((s) => s.val > 0);
    const total = slices.reduce((a, b) => a + b.val, 0);
    if (slices.length === 0 || total === 0) {
      return <StateEmpty title="No proportional data yet" description="Log study tasks, focus sessions, or mocks to see your real subject share." />;
    }
    const r = 68;
    const cx = 130;
    const cy = 110;
    const circ = 2 * Math.PI * r;
    let offset = 0;
    return (
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 24 }}>
        <svg viewBox="0 0 260 220" style={{ width: 240, maxWidth: '100%', height: 'auto' }} role="img" aria-label="Subject share donut chart">
          {slices.map((s) => {
            const len = (s.val / total) * circ;
            const seg = (
              <circle key={s.label} cx={cx} cy={cy} r={r} fill="none" stroke={s.color} strokeWidth={28} strokeDasharray={`${len} ${circ}`} strokeDashoffset={-offset} transform={`rotate(-90 ${cx} ${cy})`} />
            );
            offset += len;
            return seg;
          })}
          <text x={cx} y={cy + 4} textAnchor="middle" fill="var(--sx-text-primary)" fontSize="13" fontFamily="var(--sx-font-mono)">{slices.length} subj</text>
        </svg>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: '0.82rem' }}>
          {slices.map((s) => (
            <div key={s.label} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ width: 10, height: 10, borderRadius: 2, background: s.color }} />
              <span>{s.label}</span>
              <span className="sx-mono sx-tabular" style={{ color: 'var(--sx-text-muted)' }}>{Math.round((s.val / total) * 100)}%</span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // 4. Activity Heatmap (84 real days = 12 weeks × 7 days)
  if (chartType === 'heatmap') {
    const today = new Date();
    const cells: Array<{ iso: string; count: number }> = [];
    for (let i = 83; i >= 0; i--) {
      const d = new Date(today.getTime() - i * 86_400_000);
      const iso = d.toISOString().slice(0, 10);
      cells.push({ iso, count: snapshot.activityByDate[iso] ?? 0 });
    }
    const maxC = Math.max(1, ...cells.map((c) => c.count));
    return (
      <div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(12, minmax(0, 1fr))', gap: 4, maxWidth: 460 }} role="img" aria-label="12-week study activity heatmap">
          {cells.map((c) => {
            const alpha = c.count === 0 ? 0.08 : Math.min(1, 0.25 + (c.count / maxC) * 0.75);
            return (
              <div
                key={c.iso}
                title={`${c.iso}: ${c.count} activity units`}
                style={{
                  aspectRatio: '1',
                  borderRadius: 3,
                  background: c.count === 0 ? 'var(--sx-bg-hover)' : `color-mix(in srgb, var(--sx-accent-primary) ${Math.round(alpha * 100)}%, transparent)`,
                  border: '1px solid var(--sx-border-hairline)'
                }}
              />
            );
          })}
        </div>
        <div className="sx-mono" style={{ fontSize: '0.72rem', color: 'var(--sx-text-muted)', marginTop: 8 }}>
          Last 84 days · Darker brass = higher real tasks/focus/mock activity.
        </div>
      </div>
    );
  }

  // 5. Radar Chart
  if (chartType === 'radar') {
    const items = snapshot.subjectSeries;
    if (items.length < 3) {
      return <StateEmpty title="Radar needs 3+ subjects" description="Select an exam/school with at least 3 subjects (e.g. NEET UG, CBSE, JEE, or custom)." />;
    }
    const cx = 170;
    const cy = 125;
    const maxR = 82;
    const pt = (idx: number, ratio: number) => {
      const ang = (Math.PI * 2 * idx) / items.length - Math.PI / 2;
      return [cx + Math.cos(ang) * maxR * ratio, cy + Math.sin(ang) * maxR * ratio] as const;
    };
    const poly = (vals: number[]) => vals.map((v, i) => pt(i, v / 100).join(',')).join(' ');
    return (
      <svg viewBox="0 0 340 250" style={{ width: 340, maxWidth: '100%', height: 'auto', display: 'block', margin: '0 auto' }} role="img" aria-label="Subject mastery radar chart">
        {[0.33, 0.66, 1].map((lv) => (
          <polygon key={lv} points={items.map((_, i) => pt(i, lv).join(',')).join(' ')} fill="none" stroke="var(--sx-border-subtle)" strokeWidth="1" />
        ))}
        {items.map((s, i) => {
          const [ex, ey] = pt(i, 1);
          const [lx, ly] = pt(i, 1.22);
          return (
            <g key={s.subject}>
              <line x1={cx} y1={cy} x2={ex} y2={ey} stroke="var(--sx-border-hairline)" />
              <text x={lx} y={ly + 3} textAnchor="middle" fill="var(--sx-text-secondary)" fontSize="9.5">{s.subject.slice(0, 12)}</text>
            </g>
          );
        })}
        <polygon points={poly(items.map((s) => s.accuracyPct))} fill="var(--sx-accent-primary)" fillOpacity={0.22} stroke="var(--sx-accent-primary)" strokeWidth="2" />
        <polygon points={poly(items.map((s) => s.taskPct))} fill="var(--sx-accent-secondary)" fillOpacity={0.14} stroke="var(--sx-accent-secondary)" strokeWidth="1.5" strokeDasharray="3 3" />
      </svg>
    );
  }

  // 6. Progress Rings
  if (chartType === 'progress-ring') {
    const pctMetrics = snapshot.metrics.filter((m) => m.unit === '%').slice(0, 6);
    const r = 34;
    const c = 2 * Math.PI * r;
    return (
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: 14 }}>
        {pctMetrics.map((m, i) => {
          const pct = Math.max(0, Math.min(100, m.value));
          return (
            <div key={m.id} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
              <svg viewBox="0 0 88 88" width={88} height={88} role="img" aria-label={`${m.label}: ${pct}%`}>
                <circle cx={44} cy={44} r={r} fill="none" stroke="var(--sx-bg-hover)" strokeWidth={7} />
                <circle cx={44} cy={44} r={r} fill="none" stroke={SERIES_COLORS[i % 2]} strokeWidth={7} strokeLinecap="round" strokeDasharray={`${(pct / 100) * c} ${c}`} transform="rotate(-90 44 44)" />
                <text x={44} y={48} textAnchor="middle" fill="var(--sx-text-primary)" fontSize="13" fontWeight="600" fontFamily="var(--sx-font-mono)">{Math.round(pct)}%</text>
              </svg>
              <span style={{ fontSize: '0.74rem', color: 'var(--sx-text-secondary)', textAlign: 'center' }}>{m.label}</span>
            </div>
          );
        })}
      </div>
    );
  }

  // 7. Sparklines
  if (chartType === 'sparkline') {
    const pts = snapshot.trendPoints.length > 0 ? snapshot.trendPoints : [{ label: 'Now', value: 0, secondary: 0 }];
    return (
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 10 }}>
        {snapshot.metrics.slice(0, 6).map((m, mi) => {
          const series = pts.map((p) => (mi % 2 === 0 ? p.value : p.secondary));
          const maxV = Math.max(1, ...series, m.value);
          const poly = series.map((v, i) => {
            const x = series.length === 1 ? 60 : (i / (series.length - 1)) * 120;
            const y = 30 - (v / maxV) * 24;
            return `${x.toFixed(1)},${y.toFixed(1)}`;
          }).join(' ');
          return (
            <div key={m.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 12px', border: '1px solid var(--sx-border-hairline)', borderRadius: 'var(--sx-radius-md)', background: 'var(--sx-bg-canvas)' }}>
              <div>
                <div style={{ fontSize: '0.72rem', color: 'var(--sx-text-muted)' }}>{m.label}</div>
                <div className="sx-mono sx-tabular" style={{ fontSize: '1.05rem', fontWeight: 600 }}>{m.value} <span style={{ fontSize: '0.7rem', color: 'var(--sx-text-muted)' }}>{m.unit}</span></div>
              </div>
              <svg viewBox="0 0 120 34" width={92} height={28} aria-hidden="true">
                {series.length > 1 ? <polyline points={poly} fill="none" stroke={SERIES_COLORS[mi % 2]} strokeWidth="2" /> : <line x1="0" y1="26" x2="120" y2="26" stroke={SERIES_COLORS[mi % 2]} strokeWidth="1.5" strokeDasharray="3 3" />}
              </svg>
            </div>
          );
        })}
      </div>
    );
  }

  // 8. Histogram
  if (chartType === 'histogram') {
    const bins = snapshot.histogramBins;
    const maxB = Math.max(1, ...bins.map((b) => b.count));
    return (
      <svg viewBox="0 0 560 200" style={{ width: '100%', maxWidth: 640, height: 'auto' }} role="img" aria-label="Mock score distribution histogram">
        {bins.map((b, i) => {
          const h = b.count > 0 ? Math.max(8, (b.count / maxB) * 130) : 2;
          const x = 32 + i * 102;
          return (
            <g key={b.label}>
              <rect x={x} y={156 - h} width={76} height={h} rx={2} fill={b.count > 0 ? 'var(--sx-accent-primary)' : 'var(--sx-bg-hover)'} />
              <text x={x + 38} y={149 - h} textAnchor="middle" fill="var(--sx-text-primary)" fontSize="11" fontFamily="var(--sx-font-mono)">{b.count}</text>
              <text x={x + 38} y={178} textAnchor="middle" fill="var(--sx-text-muted)" fontSize="10" fontFamily="var(--sx-font-mono)">{b.label}</text>
            </g>
          );
        })}
      </svg>
    );
  }

  // 9. Calendar Grid (current month)
  if (chartType === 'calendar') {
    const now = new Date();
    const year = now.getUTCFullYear();
    const month = now.getUTCMonth();
    const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
    const monthName = now.toLocaleString('en', { month: 'long', year: 'numeric' });
    return (
      <div>
        <div className="sx-eyebrow" style={{ marginBottom: 8 }}>{monthName} (UTC)</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 5, maxWidth: 420 }} role="img" aria-label={`Study calendar for ${monthName}`}>
          {Array.from({ length: daysInMonth }, (_, idx) => {
            const d = idx + 1;
            const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
            const cnt = snapshot.activityByDate[iso] ?? 0;
            return (
              <div
                key={iso}
                title={`${iso}: ${cnt} logged`}
                className="sx-mono sx-tabular"
                style={{
                  padding: '8px 4px',
                  textAlign: 'center',
                  fontSize: '0.72rem',
                  borderRadius: 'var(--sx-radius-xs)',
                  border: '1px solid var(--sx-border-hairline)',
                  background: cnt > 0 ? 'var(--sx-accent-soft)' : 'var(--sx-bg-canvas)',
                  color: cnt > 0 ? 'var(--sx-accent-primary)' : 'var(--sx-text-muted)'
                }}
              >
                {d}{cnt > 0 ? '·' : ''}
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // 10. Subject Comparison (Grouped horizontal bars)
  if (snapshot.subjectSeries.length === 0) {
    return <StateEmpty title="No subjects to compare" description="Select an exam/school or add tasks and mock attempts to compare subjects." />;
  }
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }} role="img" aria-label="Subject comparison bars">
      {snapshot.subjectSeries.map((s) => (
        <div key={s.subject} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem' }}>
            <strong>{s.subject}</strong>
            <span className="sx-mono sx-tabular" style={{ color: 'var(--sx-text-muted)' }}>Acc {s.accuracyPct}% · Tasks {s.taskPct}% · {s.focusMin}m · {s.mistakesOpen} gaps</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            <div style={{ height: 7, background: 'var(--sx-bg-hover)', borderRadius: 4, overflow: 'hidden' }}>
              <div style={{ width: `${s.accuracyPct}%`, height: '100%', background: 'var(--sx-accent-primary)' }} />
            </div>
            <div style={{ height: 5, background: 'var(--sx-bg-hover)', borderRadius: 4, overflow: 'hidden' }}>
              <div style={{ width: `${s.taskPct}%`, height: '100%', background: 'var(--sx-accent-secondary)' }} />
            </div>
          </div>
        </div>
      ))}
      <div className="sx-mono" style={{ fontSize: '0.7rem', color: 'var(--sx-text-muted)' }}>Brass: Accuracy % · Teal: Task Completion %</div>
    </div>
  );
}
