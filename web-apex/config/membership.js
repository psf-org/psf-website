import { SITE } from "./site";

export const MEMBERSHIP_CATEGORIES = {
  "golden-circle": {
    title: "Golden Circle",
    kicker: "Top-Tier Membership",
    subtitle: "Premium membership for Rwanda's leading enterprises.",
    accent: "#f59e0b",
    icon: "award",
    forWho:
      "Large corporations, multinationals, and high-revenue businesses operating in Rwanda.",
    markdown: `
## What is Golden Circle?

Golden Circle is PSF's premium membership tier — designed for Rwanda's largest and most
influential businesses. Members enjoy the highest level of access, visibility, and influence
within the federation.

## Who is it for?

Golden Circle is suited for **large enterprises, multinationals, and high-revenue
companies** that want a seat at the table in shaping Rwanda's private-sector agenda.

## Benefits

- **Direct access** to PSF leadership and senior government officials
- **Priority representation** in policy advocacy and high-level dialogues
- **Premium visibility** at PSF events — speaking slots, branded stands, sponsorship opportunities
- **Exclusive networking** through Golden Circle CEO breakfasts and roundtables
- **Strategic intelligence** — early access to research, market briefs, and policy updates
- **Concierge support** for member affairs and business development

## Fee structure

*To be confirmed by the Membership & Golden Circle Coordination office.*

## How to apply

Apply through the Members Portal or contact the Golden Circle Coordination office directly
for a personalized onboarding.
    `,
  },

  indashyikirwa: {
    title: "Indashyikirwa",
    kicker: "Distinguished Membership",
    subtitle:
      "Recognized excellence — for established businesses leading their sectors.",
    accent: "#8b5cf6",
    icon: "sparkle",
    forWho:
      "Established mid-to-large businesses with strong sector leadership.",
    markdown: `
## What is Indashyikirwa?

Indashyikirwa — meaning *the unmatched* — is a distinguished membership category recognizing
businesses that have established themselves as leaders within their sectors.

## Who is it for?

Indashyikirwa is for **established mid-to-large enterprises** with a track record of excellence,
innovation, or significant contribution to their industry.

## Benefits

- Strong representation in cluster-level dialogues and advocacy
- Access to sector-specific research and market intelligence
- Priority registration for B2B matchmaking events
- Recognition at PSF Annual General Meeting and flagship events
- Discounted rates on PSF training programs

## How to apply

Submit your application through the Members Portal. Eligibility is reviewed by the
respective cluster leadership.
    `,
  },

  ordinary: {
    title: "Ordinary",
    kicker: "Standard Membership",
    subtitle:
      "The foundation tier — open to all registered Rwandan businesses.",
    accent: "#10b981",
    icon: "users",
    forWho: "Small, medium, and growing businesses of all sizes across Rwanda.",
    markdown: `
## What is Ordinary membership?

Ordinary membership is PSF's foundation tier — accessible to **any registered business in
Rwanda**, regardless of size or sector. It's where most members start.

## Who is it for?

- Small and medium-sized enterprises (SMEs)
- Growing businesses establishing themselves in their market
- Sole proprietors and cooperatives
- Any registered Rwandan business looking to connect with the broader private sector

## Benefits

- Voting rights in cluster and association elections
- Access to PSF advocacy and policy briefings
- Eligibility to participate in PSF events, trainings, and trade missions
- Access to the **PSF Health Scheme** (optional enrolment)
- Listing in the PSF member directory
- B2B networking opportunities within your cluster

## How to apply

The fastest route is online — visit the [Members Portal](${SITE.membersUrl}) and complete
the application. You'll need your business registration certificate, TIN number, and basic
contact details.
    `,
  },

  "junior-giants": {
    title: "Junior Giants",
    kicker: "Youth & Emerging Entrepreneur Membership",
    subtitle: "For the next generation of business leaders.",
    accent: "#ec4899",
    icon: "sparkle",
    forWho:
      "Young entrepreneurs, startups, and emerging businesses owned by Rwandans under 35.",
    markdown: `
## What is Junior Giants?

Junior Giants is PSF's dedicated membership track for **young entrepreneurs and emerging
businesses** — recognizing that today's young founders are tomorrow's industry leaders.

## Who is it for?

- Entrepreneurs **under 35 years old**
- Early-stage startups (less than 5 years old)
- Youth-led cooperatives
- Student-founded ventures

## Benefits

- Subsidized membership fees
- Dedicated mentoring through PSF Senior Members and Golden Circle CEOs
- Access to youth-focused trainings, hackathons, and pitch competitions
- Reduced registration fees for PSF events
- Pathway to the **Specialized Cluster** for youth advocacy
- Networking with other young founders across Rwanda

## How to apply

Apply through the Members Portal. You'll need proof of age (national ID), business
registration, and a brief description of your venture.
    `,
  },
};
