import Link from "next/link";
import "./Button.css";

/**
 * Variants:
 *   primary  -> green filled (default)
 *   orange   -> orange filled (membership / CTA)
 *   outline  -> green outline
 *   ghost    -> transparent
 *   white    -> white filled (used on dark backgrounds)
 *   danger   -> red
 *
 * Sizes: sm | md | lg
 * Pass `href` to render as <Link>, pass `external` to render <a target="_blank">.
 */
export default function Button({
  children,
  variant = "primary",
  size = "md",
  href,
  external = false,
  type = "button",
  fullWidth = false,
  disabled = false,
  className = "",
  iconLeft,
  iconRight,
  ...rest
}) {
  const cls =
    `btn btn--${variant} btn--${size} ${fullWidth ? "btn--full" : ""} ${className}`.trim();

  const content = (
    <>
      {iconLeft && (
        <span className="btn__icon btn__icon--left">{iconLeft}</span>
      )}
      <span className="btn__label">{children}</span>
      {iconRight && (
        <span className="btn__icon btn__icon--right">{iconRight}</span>
      )}
    </>
  );

  if (href && external) {
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className={cls}
        {...rest}
      >
        {content}
      </a>
    );
  }
  if (href) {
    return (
      <Link href={href} className={cls} {...rest}>
        {content}
      </Link>
    );
  }
  return (
    <button type={type} className={cls} disabled={disabled} {...rest}>
      {content}
    </button>
  );
}
