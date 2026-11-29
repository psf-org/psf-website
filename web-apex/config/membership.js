// Membership categories shown on /membership. Source: PSF membership pages (old psf.org.rw), Nov 2026.
// Three categories today: Golden Circle, Indashyikirwa, Ordinary. New categories come with the membership agenda
// under study: copy a block, give it a new slug and order, set published: true. Menus and pages follow automatically.
// Fees are written in each category's markdown so the Membership office can change them in one place.

export const MEMBERSHIP_NOTE =
  "Membership categories and fees are being reviewed by the PSF Board. Confirm the current fee for your sector with the PSF membership office before paying.";

export const MEMBERSHIP_CATEGORIES = {
  "golden-circle": {
    order: 1,
    published: true,
    title: "Golden Circle",
    kicker: "Business champions",
    subtitle: "Leading companies that invest in Rwanda and work with PSF on the country's business climate.",
    accent: "#b7791f",
    icon: "award",
    forWho: "Companies that have invested significantly in Rwanda's economy, especially in innovative solutions.",
    fee: "From 5,000,000 Frw a year",
    markdown: `
## Why Golden Circle?
The Golden Circle brings together business champions and leading industry operators to network and exchange trade and investment ideas with other strategic enterprises and potential partners.

Members discuss and champion the issues that shape doing business in Rwanda: investment and public-private partnerships, policy and regulatory reforms, and regional integration, all to improve the business climate.

The club is open to companies that have invested in Rwanda's economy, especially in innovative solutions that benefit the country.

## Annual subscription
- Minimum annual subscription: **5,000,000 Frw**
- Platinum level: **20,000,000 Frw**

## Benefits
- High-level meetings with local and international policy makers on urgent and emerging issues.
- Exclusive networking events hosted by the Government or by the PSF Chairperson or CEO.
- Follow-up of company-specific issues with Government by PSF's top executives.
- Tax advisory, and follow-up of the issues a member raises.
- Invitations to thematic breakfast meetings with high-level speakers (ministers, international experts).
- Consideration for PSF's national and international events: business forums, trade missions and Government business delegations.
- Business travel abroad organised by PSF partners, on a complimentary basis where offered.
- Marketing opportunities and discounts on PSF platforms and products, including the Expo, and a recommendation for the Quitus fiscal.
- A profile in the Golden Circle profiler and on the PSF website, linked to the member's website.
- Public-private dialogue platforms and business-to-business forums with foreign delegations.
- Participation in PSF's Annual General Meeting.
- Access to the PSF Health Scheme.
    `,
  },

  indashyikirwa: {
    order: 2,
    published: true,
    title: "Indashyikirwa",
    kicker: "Business champions in the districts",
    subtitle: "The Golden Circle idea at district level, so private-sector participation reaches every part of the country.",
    accent: "#6b46c1",
    icon: "sparkle",
    forWho: "Leading businesses in a district that want a public-private platform for local investment.",
    fee: "From 200,000 Frw a year",
    markdown: `
## Business champions at district level
After the Golden Circle was set up and running, the same idea was taken to the districts so that private-sector participation in Rwanda's development is spread evenly across the country.

*Indashyikirwa* is Kinyarwanda for "champions". Districts have development master plans aligned with the national economic programmes; Indashyikirwa members need a strong public-private partnership platform to shape and carry out their district's investment agenda.

## Annual subscription
- Minimum annual subscription: **200,000 Frw**

## Benefits
- A public-private dialogue platform with district leadership on the district's investment agenda.
- Representation of district business interests through PSF.
- PSF events, trainings and business opportunities in the district and nationally.
    `,
  },

  ordinary: {
    order: 3,
    published: true,
    title: "Ordinary",
    kicker: "Membership through your sector",
    subtitle: "Open to businesses through their professional associations, chambers, cooperatives and industry chains.",
    accent: "#1a7a3f",
    icon: "users",
    forWho: "Registered businesses joining PSF through their sector's association, chamber or cooperative.",
    fee: "Fee set by your sector",
    markdown: `
## Who can join
Membership is open to business professional organisations: associations, chambers, cooperatives and industry chains. Members are businesses grouped into professional associations, all committed to addressing the challenges of developing Rwanda's private sector.

Members are grouped by sector (for example mining, commerce and services, financial institutions) inside PSF's five clusters.

## Membership fee
The fee depends on the sector you belong to. Ask the PSF office or your association for the current amount.

## Benefits
- Representation and advocacy on the issues that affect your sector.
- PSF events, trainings, exhibitions and trade missions.
- Business information and networking through your cluster and association.
- Access to the PSF Health Scheme.
    `,
  },
};

/** How to apply (steps from PSF's membership page). */
export const HOW_TO_APPLY = [
  "Identify your business activity and the sector it belongs to.",
  "Download and fill in the membership application form, or apply online when the Members Portal opens.",
  "Attach a copy of your certificate of registration.",
  "Pay the membership fee for your sector.",
  "Submit the form with the bank slip at the nearest PSF office.",
  "Receive your membership card.",
];

export const publishedCategories = () =>
  Object.entries(MEMBERSHIP_CATEGORIES)
    .filter(([, m]) => m.published)
    .sort(([, a], [, b]) => a.order - b.order);
