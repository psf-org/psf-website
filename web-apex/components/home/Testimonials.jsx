"use client";

import { useEffect, useState } from "react";
import Section from "@/components/common/Section";
import Eyebrow from "@/components/common/Eyebrow";
import Button from "@/components/common/Button";
import Icon from "@/components/common/Icon";
import FeedbackModal from "@/components/common/FeedbackModal";
import "./Testimonials.css";

export default function Testimonials({ items = [] }) {
  const [index, setIndex] = useState(0);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!Array.isArray(items) || items.length <= 1) return;
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    const id = setInterval(() => setIndex((i) => (i + 1) % items.length), 7000);
    return () => clearInterval(id);
  }, [items.length]);

  if (!Array.isArray(items) || items.length === 0) return null;
  const current = items[index];

  return (
    <>
      <Section variant="deep" padding="loose" id="testimonials">
        <div className="testim">
          <Eyebrow color="rgba(255,255,255,0.85)">Voices</Eyebrow>
          <h2>What our members are saying</h2>
          <div className="testim__stars" aria-hidden="true">
            ★★★★★
          </div>
          <blockquote className="testim__quote">"{current.body}"</blockquote>
          <div className="testim__author">
            <div className="testim__name">{current.submitter_name}</div>
            {current.submitter_organization && (
              <div className="testim__org">
                {current.submitter_organization}
              </div>
            )}
          </div>
          {items.length > 1 && (
            <div className="testim__dots">
              {items.map((_, i) => (
                <button
                  key={i}
                  type="button"
                  className={i === index ? "active" : ""}
                  aria-label={`Testimonial ${i + 1}`}
                  onClick={() => setIndex(i)}
                />
              ))}
            </div>
          )}
          <div className="testim__cta">
            <Button
              variant="orange"
              size="md"
              onClick={() => setOpen(true)}
              iconRight={<Icon name="send" size={16} />}
            >
              Add your feedback
            </Button>
          </div>
        </div>
      </Section>
      <FeedbackModal open={open} onClose={() => setOpen(false)} />
    </>
  );
}
