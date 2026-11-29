import Link from "next/link";

/** Previous · 1 2 3 · Next. `href(n)` builds the link for page n. Nothing is shown for a single page. */
export default function Pager({ page, pages, href, label = "Pages" }) {
  if (!pages || pages <= 1) return null;
  const nums = [];
  for (let n = 1; n <= pages; n += 1) {
    if (n === 1 || n === pages || Math.abs(n - page) <= 1) nums.push(n);
    else if (nums[nums.length - 1] !== "…") nums.push("…");
  }
  return (
    <nav className="evpager" aria-label={label}>
      {page > 1 ? <Link href={href(page - 1)} rel="prev">‹ Previous</Link> : <span className="is-off">‹ Previous</span>}
      {nums.map((n, i) => (n === "…" ? <span key={`gap${i}`} className="is-off">…</span>
        : n === page ? <span key={n} className="is-current" aria-current="page">{n}</span>
          : <Link key={n} href={href(n)}>{n}</Link>))}
      {page < pages ? <Link href={href(page + 1)} rel="next">Next ›</Link> : <span className="is-off">Next ›</span>}
    </nav>
  );
}
