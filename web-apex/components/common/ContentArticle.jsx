import Container from "./Container";
import Markdown from "./Markdown";

// maxWidth="100%" is used inside page layouts that already have a column (topic pages, missions).
export default function ContentArticle({ markdown, children, maxWidth = 760 }) {
  const inColumn = maxWidth === "100%";
  return (
    <Container>
      <div style={{ maxWidth, margin: "0 auto" }}>
        <Markdown style={{ maxWidth: inColumn ? "72ch" : "none" }}>{markdown}</Markdown>
        {children}
      </div>
    </Container>
  );
}
