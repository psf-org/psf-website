import Image from "next/image";
import Link from "next/link";
import ContentArticle from "./ContentArticle";
import "./TopicPage.css";

const slug = (t) => t.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export function headings(markdown = "") {
  return [...markdown.matchAll(/^##\s+(.+)$/gm)].map((m) => ({ id: slug(m[1].trim()), text: m[1].trim() }));
}

export default function TopicPage({ kicker, title, lead, image, breadcrumb = [], markdown, children, aside, facts = [], related = [] }) {
  const toc = headings(markdown);
  return (
    <article className="topic">
      <header className="topic__hero">
        <div className="topic__hero-inner">
          {breadcrumb.length > 0 && (
            <nav className="topic__crumbs" aria-label="Breadcrumb">
              <Link href="/">Home</Link>
              {breadcrumb.map((b) => (b.href ? <Link key={b.label} href={b.href}>{b.label}</Link> : <span key={b.label}>{b.label}</span>))}
            </nav>
          )}
          {kicker && <p className="topic__kicker">{kicker}</p>}
          <h1>{title}</h1>
          {lead && <p className="topic__lead">{lead}</p>}
        </div>
        {image && (
          <div className="topic__media">
            <Image src={image} alt="" fill sizes="(max-width: 900px) 100vw, 50vw" style={{ objectFit: "cover" }} priority />
          </div>
        )}
      </header>
      <div className="topic__body">
        {toc.length > 2 && (
          <nav className="topic__toc" aria-label="On this page">
            <p>On this page</p>
            <ol>{toc.map((h) => <li key={h.id}><a href={`#${h.id}`}>{h.text}</a></li>)}</ol>
          </nav>
        )}
        <div className="topic__main">
          {children}
          {markdown && <ContentArticle markdown={markdown} maxWidth="100%" />}
        </div>
        {(aside || facts.length > 0 || related.length > 0) && (
          <aside className="topic__aside">
            {facts.length > 0 && (
              <dl className="topic__facts">
                {facts.map((f) => <div key={f.label}><dt>{f.label}</dt><dd>{f.value}</dd></div>)}
              </dl>
            )}
            {aside}
            {related.length > 0 && (
              <div className="topic__related">
                <p>Related</p>
                {related.map((r) => <Link key={r.href} href={r.href}>{r.label}</Link>)}
              </div>
            )}
          </aside>
        )}
      </div>
    </article>
  );
}
