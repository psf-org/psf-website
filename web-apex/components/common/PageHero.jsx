import Link from "next/link";
import Container from "./Container";
import Icon from "./Icon";
import "./PageHero.css";

/**
 * Dark-green hero band used on every inner page.
 * Renders: breadcrumb + centered title (+ optional kicker / subtitle).
 *
 * Props:
 *   title: required
 *   kicker / subtitle / breadcrumb: optional
 *   variant: "default" (deep green) | "tinted" (lighter)
 */
export default function PageHero({
  title,
  kicker,
  subtitle,
  breadcrumb = [],
  variant = "default",
}) {
  return (
    <header className={`page-hero page-hero--${variant}`}>
      <Container>
        {breadcrumb.length > 0 && (
          <nav className="page-hero__crumb" aria-label="Breadcrumb">
            <Link href="/">Home</Link>
            {breadcrumb.map((b, i) => (
              <span key={i} className="page-hero__crumb-step">
                <Icon name="chevronRight" size={12} />
                {b.href ? (
                  <Link href={b.href}>{b.label}</Link>
                ) : (
                  <span>{b.label}</span>
                )}
              </span>
            ))}
          </nav>
        )}
        {kicker && <div className="page-hero__kicker">{kicker}</div>}
        <h1 className="page-hero__title">{title}</h1>
        {subtitle && <p className="page-hero__subtitle">{subtitle}</p>}
      </Container>
    </header>
  );
}
