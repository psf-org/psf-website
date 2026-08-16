import Container from "./Container";
import "./Section.css";

/**
 * Vertical-padded section with optional background tint.
 * variant: "default" | "tinted" | "deep" | "cream"
 */
export default function Section({
  children,
  variant = "default",
  padding = "default",
  wide = false,
  id,
  className = "",
}) {
  return (
    <section
      id={id}
      className={`sect sect--${variant} sect--pad-${padding} ${className}`.trim()}
    >
      <Container wide={wide}>{children}</Container>
    </section>
  );
}
