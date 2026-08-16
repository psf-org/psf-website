import PageHero from "@/components/common/PageHero";
import Section from "@/components/common/Section";
import Container from "@/components/common/Container";
import Eyebrow from "@/components/common/Eyebrow";
import FeedbackQR from "@/components/contact/FeedbackQR";
import ContactForm from "@/components/contact/ContactForm";
import FeedbackHowTo from "@/components/common/FeedbackHowTo";

import { SITE } from "@/config/site";
import "@/components/contact/Contact.css";
import "@/components/contact/Feedback.css";

export const metadata = {
  title: "Share Feedback",
  description:
    "Suggest, compliment, raise concerns, or share a testimonial — and print our QR code to post in your office.",
};

export default function FeedbackPage() {
  const feedbackUrl = `${SITE.url}/feedback`;

  return (
    <>
      <PageHero
        title="Share Feedback"
        kicker="We're listening"
        subtitle="Suggestions, compliments, concerns, testimonials — every message helps us improve."
        breadcrumb={[{ label: "Feedback" }]}
      />

      <Section padding="default">
        <Container>
          <div className="fb-grid">
            <aside>
              <div className="fb-qr-card">
                <Eyebrow>Scan & share</Eyebrow>
                <h3>Print this QR code</h3>
                <p>
                  Post it in your office, on event stands, at the reception —
                  anyone who scans it lands on this feedback page.
                </p>
                <FeedbackQR url={feedbackUrl} />
                <div className="fb-qr-card__url">{feedbackUrl}</div>
              </div>
            </aside>

            <div>
              <h2>What's on your mind?</h2>
              <p className="fb-lead">
                Pick a category and write us a note. We read every message — and
                if you'd like a reply, include your email and we'll respond
                directly.
              </p>
              <FeedbackHowTo />
              <ContactForm />
            </div>
          </div>
        </Container>
      </Section>
    </>
  );
}
