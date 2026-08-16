"use client";

import { useState } from "react";
import Container from "./Container";
import Icon from "./Icon";
import "./FAQAccordion.css";

export default function FAQAccordion({ items = [] }) {
  const [open, setOpen] = useState(null);

  return (
    <Container>
      <div className="faq" style={{ maxWidth: 760, margin: "0 auto" }}>
        {items.map((item, i) => (
          <div key={i} className="faq__item" data-open={open === i}>
            <button
              type="button"
              className="faq__q"
              aria-expanded={open === i}
              onClick={() => setOpen(open === i ? null : i)}
            >
              <span>{item.q}</span>
              <Icon name="chevronDown" size={20} className="faq__icon" />
            </button>
            <div className="faq__a" hidden={open !== i}>
              <p>{item.a}</p>
            </div>
          </div>
        ))}
      </div>
    </Container>
  );
}
