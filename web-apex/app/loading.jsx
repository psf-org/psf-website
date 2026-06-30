import Section from "@/components/common/Section";

export default function Loading() {
  return (
    <Section padding="loose">
      <div style={{ textAlign: "center", color: "var(--psf-ink-500)" }}>
        <div
          style={{
            width: 48,
            height: 48,
            border: "3px solid var(--psf-green-100)",
            borderTopColor: "var(--psf-green-500)",
            borderRadius: "50%",
            margin: "0 auto var(--s-3)",
            animation: "spin 0.8s linear infinite",
          }}
        />
        Loading…
      </div>
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </Section>
  );
}
