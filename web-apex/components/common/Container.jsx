import "./Container.css";

export default function Container({
  children,
  wide = false,
  className = "",
  ...rest
}) {
  return (
    <div
      className={`container ${wide ? "container--wide" : ""} ${className}`.trim()}
      {...rest}
    >
      {children}
    </div>
  );
}
