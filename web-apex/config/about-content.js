// Static content for /about/* pages. Replace as Comms team provides copy.
// Future: move to DB-backed CMS; expose via /api/v1/public/pages/{slug}.

export const ABOUT_PAGES = {
  background: {
    title: "Background",
    kicker: "About PSF",
    subtitle: "How the Private Sector Federation came to be.",
    markdown: `
The Private Sector Federation (PSF) was established in **1999** as the apex
private-sector body in Rwanda, formed to represent and advocate for the
interests of Rwanda's business community.

## Origins
PSF emerged from the consolidation of several business associations into a
unified voice for the private sector. Through successive reforms — most
significantly the **2022 restructuring** that organized members into 5 sectoral
clusters — PSF has continually adapted to better serve members.

## Today
We represent over **3,500 member organizations** across Agriculture & Livestock,
Industry, Service, Trade, and Specialized clusters. Members range from
multinational corporations to micro-enterprises, cooperatives, and youth/women
entrepreneur networks.

## Going forward
Our mission remains constant: **to be the voice of business in Rwanda** —
shaping policy, opening markets, building capacity, and creating opportunities
for every Rwandan business to thrive.
    `,
  },

  "psf-25": {
    title: "PSF @ 25",
    kicker: "Milestone",
    subtitle: "25 years of advocacy, growth, and partnership.",
    markdown: `
*To be provided by the Communications team.*

This page will showcase PSF's 25-year journey through key milestones,
achievements, and the people who built the organization.
    `,
  },

  strategies: {
    title: "Strategies",
    kicker: "Strategic Direction",
    subtitle: "Our blueprint for 2024–2029.",
    markdown: `
The PSF strategic plan for **2024–2029** provides the blueprint for our
interventions across the 5 clusters, organized under four chapters:
introduction, cluster analysis, strategic framework, and implementation framework.

## Strategic pillars
1. **Membership mobilization** — growing and engaging our member base
2. **Advocacy** — shaping policy in favour of business
3. **Business development** — direct services for member growth
4. **Capacity building** — skills, training, and knowledge transfer
5. **Institutional strengthening** — building PSF's organizational capability
6. **Cross-cutting areas** — gender, youth, environment, digitization

## Implementation
Each cluster develops cluster-specific action plans aligned to these pillars,
coordinated through the PSF Secretariat to maximize synergy and avoid duplication.
    `,
  },

  "mission-values": {
    title: "Mission & Values",
    kicker: "What guides us",
    markdown: `
## Mission
To be the trusted, unified voice of Rwanda's private sector — championing
business interests, opening opportunities, and growing a globally competitive
economy.

## Vision
A prosperous Rwanda powered by a vibrant, inclusive private sector.

## Our values
- **Integrity** — we act with honesty and transparency.
- **Member-first** — our members are at the centre of every decision.
- **Inclusion** — Rwandan businesses of every size, sector, gender, and region matter.
- **Excellence** — we hold ourselves to the highest standards.
- **Partnership** — we build coalitions across government, civil society, and international partners.
    `,
  },

  "business-in-rwanda": {
    title: "Business in Rwanda",
    kicker: "Country Profile",
    subtitle:
      "What makes Rwanda one of Africa's most attractive business destinations.",
    markdown: `
*To be provided by the Communications & Research team.*

This page will cover Rwanda's business environment: ease-of-doing-business
rankings, key sectors, regulatory framework, tax regime, infrastructure,
and the strategic advantages Rwanda offers to investors and entrepreneurs.
    `,
  },

  "subsidiary-sites": {
    title: "Subsidiary Sites",
    kicker: "PSF Network",
    subtitle: "Specialized portals serving specific PSF functions.",
    markdown: `
PSF operates several specialized digital platforms supporting different
member services and business functions:

- **[Members Portal](https://members.psf.org.rw)** — membership applications, renewals, and member-only services
- **[Stand Booking](https://booking.psf.org.rw)** — book exhibition stands for PSF Expos
- **[BRC Site](https://brc.psf.org.rw)** — Business Recovery Centre resources
- **[Financing Gateway](https://financing.psf.org.rw)** — connecting members to financing opportunities
- **Accounts (this site's backend)** — unified login for all PSF digital services

All sites share a single unified login. One account, every PSF service.
    `,
  },

  faq: {
    title: "Frequently Asked Questions",
    kicker: "Help & Answers",
    subtitle: "Quick answers to common questions about PSF and membership.",
    // FAQ uses the accordion component (see ContentArticle below)
    accordion: [
      {
        q: "Who can become a PSF member?",
        a: "Any registered business operating in Rwanda — from sole proprietors to large companies. Membership categories (Golden Circle, Indashyikirwa, Ordinary, Junior Giants) determine fees and benefits.",
      },
      {
        q: "What is a 'cluster'?",
        a: "PSF members are organized into 5 sectoral clusters: Agriculture & Livestock, Industry, Service, Trade, and Specialized (youth, women, persons with disabilities). Each cluster has its own leadership and member associations.",
      },
      {
        q: "How do I join a member association?",
        a: "Each association manages its own membership. From the cluster page, you can request the list of associations under that cluster — the cluster lead will respond with contact details.",
      },
      {
        q: "How can I become a member?",
        a: "Visit the Members Portal at members.psf.org.rw, complete the membership application, and choose your category. Once approved, you'll have full access to PSF services.",
      },
      {
        q: "How do I attend PSF events?",
        a: "Most PSF events are open to members and the public. The Events section lists upcoming exhibitions, RITF Expo, GBF, and other forums — click 'Register' on any event card to RSVP.",
      },
      {
        q: "How can I provide feedback?",
        a: "Use the floating 'Share feedback' button (visible on every page), the Contact form, or email secretariat@psf.org.rw directly.",
      },
    ],
  },
};
