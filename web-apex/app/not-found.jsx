import Link from "next/link";
import Section from "@/components/common/Section";
import Container from "@/components/common/Container";
import Button from "@/components/common/Button";
import Icon from "@/components/common/Icon";

export const metadata = { title: "Page not found" };

const QUICK_LINKS = [
  { label: "Home", href: "/" },
  { label: "About PSF", href: "/about" },
  { label: "Clusters", href: "/clusters" },
  { label: "Membership", href: "/membership" },
  { label: "Events", href: "/events" },
  { label: "Contact", href: "/contact" },
];

export default function NotFound() {
  return (
    <Section padding="loose">
      <Container>
        <div
          style={{
            maxWidth: 640,
            margin: "0 auto",
            textAlign: "center",
          }}
        >
          <div
            style={{
              display: "inline-flex",
              background: "var(--psf-green-50)",
              color: "var(--psf-green-700)",
              padding: "12px 20px",
              borderRadius: "var(--radius-full)",
              marginBottom: "var(--s-5)",
              fontWeight: 700,
              letterSpacing: "0.05em",
            }}
          >
            404 · Not Found
          </div>

          <h1 style={{ marginBottom: "var(--s-3)" }}>Page not found</h1>
          <p
            style={{
              color: "var(--psf-ink-600)",
              fontSize: "var(--fs-lg)",
              marginBottom: "var(--s-7)",
            }}
          >
            The page you're looking for doesn't exist or has been moved. Try one
            of these instead — or let our AI help you find what you need.
          </p>

          <div
            style={{
              display: "flex",
              gap: "var(--s-3)",
              justifyContent: "center",
              flexWrap: "wrap",
              marginBottom: "var(--s-8)",
            }}
          >
            <Button
              href="/"
              variant="primary"
              size="lg"
              iconLeft={<Icon name="chevronLeft" size={18} />}
            >
              Back to home
            </Button>
            <Button href="/contact" variant="outline" size="lg">
              Contact us
            </Button>
          </div>

          <div
            style={{
              background: "var(--psf-green-50)",
              border: "1px solid var(--psf-green-100)",
              borderRadius: "var(--radius-lg)",
              padding: "var(--s-5)",
              marginBottom: "var(--s-7)",
            }}
          >
            <div
              style={{
                display: "inline-flex",
                gap: 8,
                alignItems: "center",
                marginBottom: "var(--s-3)",
                color: "var(--psf-green-700)",
                fontWeight: 600,
              }}
            >
              <Icon name="ai" size={18} />
              <span>Ask PSF AI</span>
            </div>
            <p
              style={{
                fontSize: 14,
                color: "var(--psf-ink-700)",
                margin: "0 0 var(--s-3)",
              }}
            >
              Coming after Expo — our AI assistant will be able to answer
              questions about PSF services, membership, events, and more. In the
              meantime, try the quick links below.
            </p>
            <Button variant="outline" size="sm" disabled>
              Try AI (coming soon)
            </Button>
          </div>

          <div>
            <h2
              style={{
                fontSize: 16,
                marginBottom: "var(--s-3)",
                color: "var(--psf-ink-700)",
              }}
            >
              Popular pages
            </h2>
            <div
              style={{
                display: "flex",
                gap: 8,
                flexWrap: "wrap",
                justifyContent: "center",
              }}
            >
              {QUICK_LINKS.map((q) => (
                <Link
                  key={q.href}
                  href={q.href}
                  style={{
                    padding: "10px 18px",
                    background: "white",
                    border: "1px solid var(--psf-ink-200)",
                    borderRadius: "var(--radius-full)",
                    color: "var(--psf-ink-700)",
                    fontSize: 14,
                    fontWeight: 500,
                    transition: "border-color 0.15s, color 0.15s",
                  }}
                >
                  {q.label}
                </Link>
              ))}
            </div>
          </div>
        </div>
      </Container>
    </Section>
  );
}
