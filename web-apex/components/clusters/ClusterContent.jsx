import ReactMarkdown from "react-markdown";
import "./ClusterContent.css";

export default function ClusterContent({ markdown }) {
  return (
    <article className="cluster-content">
      <ReactMarkdown>{markdown}</ReactMarkdown>
    </article>
  );
}
