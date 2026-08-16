export default function DonutChart({
  data = [],
  colors = ["#10b981", "#0ea5e9", "#8b5cf6", "#f97316", "#94a3b8"],
  size = 200,
  thickness = 30,
}) {
  const total = data.reduce((s, d) => s + d.value, 0);
  if (total === 0) {
    return <div className="text-slate-500 text-sm py-6">No data yet.</div>;
  }

  const radius = size / 2;
  const inner = radius - thickness;
  const cx = radius,
    cy = radius;

  let angle = -Math.PI / 2;
  const segments = data.map((d, i) => {
    const slice = (d.value / total) * 2 * Math.PI;
    const end = angle + slice;
    const x1 = cx + radius * Math.cos(angle);
    const y1 = cy + radius * Math.sin(angle);
    const x2 = cx + radius * Math.cos(end);
    const y2 = cy + radius * Math.sin(end);
    const x3 = cx + inner * Math.cos(end);
    const y3 = cy + inner * Math.sin(end);
    const x4 = cx + inner * Math.cos(angle);
    const y4 = cy + inner * Math.sin(angle);
    const largeArc = slice > Math.PI ? 1 : 0;
    const path = `M ${x1} ${y1}
                  A ${radius} ${radius} 0 ${largeArc} 1 ${x2} ${y2}
                  L ${x3} ${y3}
                  A ${inner} ${inner} 0 ${largeArc} 0 ${x4} ${y4} Z`;
    angle = end;
    return {
      path,
      color: colors[i % colors.length],
      label: d.label,
      value: d.value,
      pct: (d.value / total) * 100,
    };
  });

  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 16,
        flexWrap: "wrap",
      }}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        {segments.map((s, i) => (
          <path key={i} d={s.path} fill={s.color}>
            <title>
              {s.label}: {s.value} ({s.pct.toFixed(1)}%)
            </title>
          </path>
        ))}
        <text
          x={cx}
          y={cy - 6}
          fontSize="16"
          fontWeight="700"
          fill="#0f172a"
          textAnchor="middle"
        >
          {total.toLocaleString()}
        </text>
        <text
          x={cx}
          y={cy + 12}
          fontSize="10"
          fill="#64748b"
          textAnchor="middle"
        >
          total
        </text>
      </svg>

      <ul
        style={{
          fontSize: 13,
          flex: 1,
          minWidth: 120,
          listStyle: "none",
          padding: 0,
        }}
      >
        {segments.map((s, i) => (
          <li
            key={i}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              padding: "4px 0",
            }}
          >
            <span
              style={{
                width: 12,
                height: 12,
                background: s.color,
                borderRadius: 3,
                flexShrink: 0,
              }}
            />
            <span style={{ flex: 1, color: "#334155" }}>{s.label}</span>
            <span style={{ color: "#64748b", fontWeight: 600 }}>
              {s.pct.toFixed(1)}%
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
