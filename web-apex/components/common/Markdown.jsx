import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import "./prose.css";

// One renderer for every Markdown field (articles, clusters, events, missions, stories, legal pages).
// GitHub-flavoured Markdown (tables, task lists, strikethrough) matches the admin editor. Raw HTML is not rendered.
const text = (c) => (Array.isArray(c) ? c.map(text).join("") : typeof c === "string" ? c : c?.props ? text(c.props.children) : "");
export const anchor = (c) => text(c).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

const external = (href) => {
  try {
    return /^https?:\/\//.test(href) && !/(^|\.)psf\.org\.rw$/.test(new URL(href).hostname);
  } catch {
    return false;
  }
};

const COMPONENTS = {
  h2: ({ children }) => <h2 id={anchor(children)}>{children}</h2>,
  h3: ({ children }) => <h3 id={anchor(children)}>{children}</h3>,
  a: ({ href = "", children }) =>
    external(href)
      ? <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>
      : <a href={href}>{children}</a>,
  img: ({ src = "", alt = "" }) => <img src={src} alt={alt} loading="lazy" decoding="async" />,
};

export default function Markdown({ children, className = "", style }) {
  if (!children) return null;
  return (
    <div className={`psf-prose ${className}`.trim()} style={style}>
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={COMPONENTS}>{children}</ReactMarkdown>
    </div>
  );
}
