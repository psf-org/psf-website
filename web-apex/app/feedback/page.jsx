import PageHero from "@/components/common/PageHero";
import Section from "@/components/common/Section";
import FeedbackQR from "@/components/contact/FeedbackQR";
import FeedbackFlow from "@/components/feedback/FeedbackFlow";
import { SITE } from "@/config/site";
import "@/components/contact/Feedback.css";

export const metadata = {
  title: "Share feedback",
  description: "Send PSF a suggestion, a compliment, a complaint or a problem blocking your business. Anonymous messages are welcome.",
};

export default function FeedbackPage() {
  const url = `${SITE.url}/feedback`;
  return (
    <>
      <PageHero title="Share feedback" kicker="We're listening" subtitle="Tell PSF what works, what doesn't and what you need. Every message is read by the team, and you can stay anonymous."
        breadcrumb={[{ label: "Feedback" }]} />
      <Section padding="default">
        <div style={{ display: "grid", gap: 28, gridTemplateColumns: "minmax(0, 1fr)", alignItems: "start" }} className="fb-layout">
          <FeedbackFlow />
          <aside className="fb-qr-card" style={{ maxWidth: 820, margin: "0 auto", width: "100%" }}>
            <h3>Print this QR code</h3>
            <p>Put it at your reception or on your event stand. Anyone who scans it lands on this page.</p>
            <FeedbackQR url={url} />
            <div className="fb-qr-card__url">{url}</div>
          </aside>
        </div>
      </Section>
    </>
  );
}
