"use client";

import { useEffect } from "react";
import Section from "@/components/common/Section";
import Container from "@/components/common/Container";
import Button from "@/components/common/Button";
import Icon from "@/components/common/Icon";

export default function Error({ error, reset }) {
  useEffect(() => {
    // Surface to console; production should ship to a logger
    if (process.env.NODE_ENV === "development") console.error(error);
  }, [error]);

  return (
    <Section padding="loose">
      <Container>
        <div style={{ maxWidth: 560, margin: "0 auto", textAlign: "center" }}>
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
              background: "#fee2e2",
              color: "var(--psf-red-600)",
              padding: "12px 20px",
              borderRadius: "var(--radius-full)",
              marginBottom: "var(--s-5)",
              fontWeight: 700,
            }}
          >
            <Icon name="alert" size={18} /> Something broke
          </div>
          <h1 style={{ marginBottom: "var(--s-3)" }}>Unexpected error</h1>
          <p
            style={{ color: "var(--psf-ink-600)", marginBottom: "var(--s-6)" }}
          >
            Our team has been notified. You can try refreshing — if the problem
            persists, please contact us.
          </p>
          <div
            style={{
              display: "flex",
              gap: 12,
              justifyContent: "center",
              flexWrap: "wrap",
            }}
          >
            <Button onClick={reset} variant="primary">
              Try again
            </Button>
            <Button href="/" variant="outline">
              Back to home
            </Button>
          </div>
        </div>
      </Container>
    </Section>
  );
}
