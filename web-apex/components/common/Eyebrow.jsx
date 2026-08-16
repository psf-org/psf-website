import "./Eyebrow.css";

/** Small kicker label rendered above section headlines. */
export default function Eyebrow({ children, color, className = "" }) {
  return (
    <div
      className={`eyebrow ${className}`.trim()}
      style={color ? { color } : undefined}
    >
      {children}
    </div>
  );
}
