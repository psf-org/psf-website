import ReactMarkdown from "react-markdown";
import Container from "./Container";
import "@/components/clusters/ClusterContent.css";

/**
 * Renders a markdown article body with PSF typography.
 * Used by About / Services / Membership / Publications content pages.
 */
export default function ContentArticle({ markdown, children, maxWidth = 880 }) {
  return (
    <Container>
      <div className="cluster-content" style={{ maxWidth, margin: "0 auto" }}>
        {markdown && <ReactMarkdown>{markdown}</ReactMarkdown>}
        {children}
      </div>
    </Container>
  );
}
