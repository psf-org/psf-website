export default function BarChart({
  data = [],
  height = 220,
  barColor = "#10b981",
}) {
  if (!Array.isArray(data) || data.length === 0) {
    return <div className="text-slate-500 text-sm py-6">No data yet.</div>;
  }

  const max = Math.max(...data.map((d) => d.value), 1);
  const barW = 100 / data.length;

  return (
    <div style={{ width: "100%", height }}>
      <svg
        viewBox={`0 0 100 ${height}`}
        preserveAspectRatio="none"
        width="100%"
        height={height}
        style={{ overflow: "visible" }}
      >
        {data.map((d, i) => {
          const h = (d.value / max) * (height - 28);
          return (
            <g key={i}>
              <rect
                x={i * barW + barW * 0.15}
                y={height - h - 20}
                width={barW * 0.7}
                height={h}
                fill={barColor}
                rx="0.4"
              >
                <title>
                  {d.label}: {d.value}
                </title>
              </rect>
              {(i % Math.ceil(data.length / 10) === 0 ||
                i === data.length - 1) && (
                <text
                  x={i * barW + barW * 0.5}
                  y={height - 4}
                  fontSize="3.5"
                  fill="#94a3b8"
                  textAnchor="middle"
                >
                  {d.label}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
