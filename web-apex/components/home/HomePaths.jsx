"use client";

import { useState } from "react";
import Link from "next/link";
import Section from "@/components/common/Section";
import Eyebrow from "@/components/common/Eyebrow";
import Icon from "@/components/common/Icon";
import "./HomePaths.css";

const PATHS = [
  { key: "start", label: "I run or want to start a business", items: [
    ["Join PSF", "Membership gives you a voice in policy, training and market access.", "/membership"],
    ["Find your cluster", "Five sectoral clusters bring businesses like yours together.", "/clusters"],
    ["Get advice and services", "Business development, training and dispute help.", "/services"],
  ] },
  { key: "member", label: "I am already a member", items: [
    // GUIDE-029: hidden for now (pages still work by address)
    // ["Meet buyers and partners", "Book B2B meetings through Business Connect.", "/connect"],
    // ["Join a trade mission", "Travel with PSF to new markets in the region and beyond.", "/trade-missions"],
    ["Book an expo stand", "Exhibit at RITF and the provincial expos.", "/events/exhibitions"],
    ["Read the newsletter", "News, opportunities and PSF positions every month.", "/newsletters"],
    ["Raise an issue", "Tell PSF what blocks your business; we take it to government.", "/feedback"],
  ] },
  { key: "partner", label: "I am an investor or partner", items: [
    ["Explore sectors", "See the value chains PSF members work in.", "/clusters"],
    ["Expos and events", "EAC trade fairs, Rubavu Beach Expo and more.", "/events"],
    ["Talk to us", "Reach the right PSF team quickly.", "/contact"],
  ] },
  { key: "public", label: "I represent a public institution", items: [
    ["Publications and positions", "Policy papers, newsletters and reports.", "/publications"],
    ["Our leadership", "Board, management and cluster leaders.", "/leadership"],
    ["Partner with PSF", "Programmes and public-private dialogue.", "/contact"],
  ] },
];

export default function HomePaths() {
  const [active, setActive] = useState(PATHS[0].key);
  const path = PATHS.find((p) => p.key === active);
  return (
    <Section padding="default">
      <div className="paths">
        <div className="paths__intro">
          <Eyebrow>Find your way</Eyebrow>
          <h2>What brings you to PSF today?</h2>
          <div className="paths__tabs" role="tablist" aria-label="Who are you">
            {PATHS.map((p) => (
              <button key={p.key} role="tab" aria-selected={p.key === active} className="paths__tab" onClick={() => setActive(p.key)}>
                {p.label}<Icon name="arrowRight" size={16} />
              </button>
            ))}
          </div>
        </div>
        <div className="paths__cards" role="tabpanel" key={active}>
          {path.items.map(([title, text, href], i) => (
            <Link key={href + title} href={href} className="paths__card" style={{ animationDelay: `${i * 60}ms` }}>
              <h3>{title}</h3>
              <p>{text}</p>
              <span className="paths__go">Go <Icon name="arrowRight" size={14} /></span>
            </Link>
          ))}
        </div>
      </div>
    </Section>
  );
}
