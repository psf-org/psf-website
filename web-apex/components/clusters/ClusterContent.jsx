import Markdown from "@/components/common/Markdown";

export default function ClusterContent({ markdown }) {
  return (
    <article>
      <Markdown>{markdown}</Markdown>
    </article>
  );
}
