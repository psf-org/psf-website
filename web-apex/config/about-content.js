// Static content for /about/* pages. Source: PSF's own pages (old psf.org.rw, PSF@25 publication), edited for the web, Nov 2026.
// Figures are PSF's own unless a source is linked. To change a page, edit its markdown below and redeploy.
import { SITE } from "./site";

const portalLines = Object.values(SITE.portals)
  .filter((p) => p.live)
  .map((p) => `- **[${p.label}](${p.url})**`)
  .join("\n");

export const ABOUT_PAGES = {
  background: {
    title: "Background",
    kicker: "About PSF",
    subtitle: "Who we are, where we come from and what PSF exists to do.",
    markdown: `
## Our background
The 1994 Genocide against the Tutsi left Rwanda's economy in ruins, and the business community was among the hardest hit. The few formal businesses that remained were inefficient and severely under-resourced.

The reforms that followed, including the creation of PSF in **1999**, revitalised the private sector and made it a key driver of Vision 2020 and beyond. Today, according to PSF, the private sector provides about **94% of employment** and contributes almost **60% of the national budget** through taxes.

## Who we are
The Private Sector Federation (PSF) is a professional organisation dedicated to promoting and representing the interests of the Rwandan business community. It is an umbrella organisation that groups **five clusters**: Agriculture and Livestock, Industry, Services, Trade, and the Specialized cluster for women, youth and persons with disabilities.

PSF was established in December 1999, replacing the former Rwanda Chamber of Commerce and Industry. Beyond a strong brand and membership base, PSF pioneered Business Development Services (BDS), has a record of advocacy wins and plays an active national, regional and international role. The clusters were formed in the 2022 restructuring, which merged the former chambers to improve coordination and performance.

## Our objectives
- Advocate for the interests of our members and represent them before public, national and international partners.
- Serve as a permanent body for dialogue and coordination between the private and public sectors.
- Promote our members' activities and help them act together on their development agenda.
- Gather and share the economic and technological information members need.
- Train members and their employees through study tours, seminars and courses.
- Organise business events and exhibitions in Rwanda, and encourage members to take part in events abroad.
- Facilitate commercial projects, and studies that advance the economy and social security.
- Advise members, or help them find advice, on diversifying or specialising their investments.
- Support and represent members in negotiations with labour unions and the ministry in charge of labour.
- Represent members before national and foreign institutions that promote trade and investment.
- Support members facing difficulties with information on access to finance and management skills.
- Serve as a platform and network for business development services.
- Build partnerships with organisations at local, regional and international level in members' interest.

## 25 years of PSF
Read how the federation and the private sector grew together in [PSF @ 25](/about/psf-25).
    `,
  },

  // Not in the menu; linked from Background and the homepage when relevant.
  "psf-25": {
    title: "PSF @ 25",
    kicker: "1999 – 2024",
    subtitle: "A 25-year journey of advocacy, growth and partnership.",
    markdown: `
Over 25 years, the Private Sector Federation has played a central role in Rwanda's economic transformation: from advocating for business-friendly reforms to driving local production through *Made in Rwanda*. Reforms in research, advocacy, governance and capacity development have made the private sector a key driver of Vision 2020 and beyond, as the economy shifted towards services and industry.

## Golden Circle
The Golden Circle, PSF's club of industry leaders, has used collective advocacy and strategic partnerships to influence policy reforms, tax matters and economic advice, including reforms on land and property taxes and VAT.

## Rebuilding the economy
Foreign direct investment has helped grow tourism, agriculture, manufacturing and construction, and private businesses contribute significantly to the national budget through taxes. PSF has promoted *Made in Rwanda* and local manufacturing, attracted investment in agribusiness, affordable housing and mining, and, through trade missions, opened new markets and partnerships for Rwandan businesses abroad.

## Expo Rwanda
Over 25 years, the Rwanda International Trade Fair has grown in the number and diversity of local and international exhibitors and in visitors. Through business-to-business (B2B) and business-to-government (B2G) meetings, it has become a strategic entry point for companies coming into the Rwandan market.

## Sector growth
Private investment transformed poultry: professional chicken farming started by 2012, and new hatcheries reduced imports of day-old chicks, eggs and meat. PSF's advocacy and capacity building have also supported wood processing, leather, automobile services, cross-border transport and, with RPMFA, private healthcare.

## Business Research Centre (BRC)
Set up in 2022, following PSF's Business Research Agenda 2021, to fill the gap in evidence-based data. BRC conducts business research that informs PSF's advocacy, through surveys, interviews and trend analysis, published as reports and policy briefs.

## Imanzi Business Institute (IBI)
PSF's capacity-building company, offering professional training, business acceleration and mentorship. IBI has trained more than 6,000 companies in areas such as business leadership, taxation, e-commerce and gender equality, and organises study tours and consultancy. [Visit IBI](https://www.ibi.org.rw/).

## Looking ahead
At 25, the cluster chairs set out the next priorities: agriculture-specific policies, food security, exports and an agriculture fund; internationally competitive industrial products; inclusive growth for women, youth and persons with disabilities; and sustainable trade.
    `,
  },

  strategies: {
    title: "Strategies",
    kicker: "Strategic direction",
    subtitle: "How PSF and its clusters plan their work.",
    markdown: `
## Agriculture and Livestock Cluster Strategic Plan 2024–2029
The plan is the blueprint for the cluster's interventions for agribusiness members. It has four chapters: introduction, cluster analysis (PESTEL, stakeholder and SWOT analyses), strategic framework, and implementation framework.

### Six strategic pillars
1. Membership mobilisation
2. Advocacy
3. Business development
4. Capacity building
5. Strengthening the cluster as an institution
6. Cross-cutting areas

The implementation framework covers the action matrix, coordination, communication and visibility, costing and resource mobilisation, and monitoring and evaluation.

### Why agriculture matters
Rwanda's Vision 2050 aims for upper-middle-income status by 2035 and high-income status by 2050, with private-sector-led growth as a fundamental driver. Agriculture employs most of the working population and remains one of the main pillars of growth; the national strategy for agricultural transformation (PSTA 4) aims to move the sector from subsistence to knowledge-based, commercial value chains.

## How the clusters work with the Secretariat
Each cluster mobilises, coordinates and advocates for its members together with the PSF Secretariat. Cluster action plans are consolidated and harmonised so that efforts reinforce each other instead of overlapping.

Other cluster strategies will be published here as they are adopted.
    `,
  },

  "mission-values": {
    title: "Mission & Values",
    kicker: "What guides us",
    markdown: `
## Mission
> Strengthen Rwanda's economy through a private sector led development by representing the profitable businesses for a prosperous Rwanda.

## Core values
- **Trust**
- **Ownership**
- **Membership focus**
- **Shared vision**
- **Transparency**
    `,
  },

  "business-in-rwanda": {
    title: "Business in Rwanda",
    kicker: "Doing business in Rwanda",
    subtitle: "Why investors choose Rwanda, and where to start.",
    markdown: `
Rwanda has built an investment environment designed to make starting and growing a business straightforward. The Rwanda Development Board (RDB) publishes the details, including the Law on Investment Promotion and Facilitation and the services of its [One Stop Centre](https://rdb.rw/one-stop-centre/).

## Business-friendly regulation
- Ranked 2nd in Africa in the World Bank's last *Doing Business* report (2020).
- The business environment is reviewed every year, and new investor-friendly reforms follow.
- A **seven-year corporate income tax holiday** for investments of at least **USD 50 million** in priority sectors (manufacturing, tourism, health, exports, energy of at least 25 MW, ICT), with at least 30% equity from the investor.

## Incentives for exporters and priority sectors
- **15%** preferential corporate income tax rate for registered investors in priority sectors, including exports, manufacturing, ICT and research and development.
- **0%** rate for international companies with their regional office in Rwanda.
- Accelerated depreciation of **50%** in the first year.
- Duty-free import of machinery and inputs within the East African Community.

## Efficient, supported processes
- Free business registration, done online with RDB, usually within hours.
- A highly digital administration.
- A one-stop centre for investors with a dedicated investment and aftercare team.

## Open to foreign investment
- No restrictions on foreign ownership.
- No restrictions on capital flows.

*Tax incentives have conditions and change with the law. Confirm with [RDB](https://rdb.rw) and the [Rwanda Revenue Authority](https://www.rra.gov.rw) before deciding. Summary based on the 2021 investment law as reported by [PwC Worldwide Tax Summaries](https://taxsummaries.pwc.com/Rwanda/Corporate/Tax-credits-and-incentives).*

## How PSF helps
Members get representation on the issues they meet when doing business, market information, trade missions, the Expo, and Business Connect meetings with other companies and institutions.
    `,
  },

  "subsidiary-sites": {
    title: "PSF websites",
    kicker: "PSF network",
    subtitle: "Websites of PSF's institutes, centres and programmes.",
    markdown: `
The Private Sector Federation runs or supports several specialised sites:

${portalLines}

PSF's five clusters each have a page on this site: see [Clusters](/clusters).
    `,
  },

  faq: {
    title: "Frequently Asked Questions",
    kicker: "Help & answers",
    subtitle: "Quick answers to common questions about PSF and membership.",
    accordion: [
      {
        q: "Who can become a PSF member?",
        a: "Businesses join through their sector's professional organisation (association, chamber, cooperative or industry chain) as Ordinary members. Leading companies can join the Golden Circle, and district business champions Indashyikirwa. See the Membership page for fees and benefits.",
      },
      {
        q: "What is a cluster?",
        a: "PSF members are organised into five clusters: Agriculture and Livestock, Industry, Services, Trade, and the Specialized cluster for women, youth and persons with disabilities. Each cluster has its own leadership and member associations.",
      },
      {
        q: "How do I apply for membership?",
        a: "Identify your sector, fill in the application form, attach your certificate of registration, pay the fee for your sector and submit the form with the bank slip at the nearest PSF office. The Membership page lists the six steps.",
      },
      {
        q: "How do I attend PSF events?",
        a: "The Events section lists upcoming exhibitions, the Rwanda International Trade Fair, forums and trade missions, with registration details on each event.",
      },
      {
        q: "How do I meet another business through PSF?",
        a: "Use Business Connect: find a company or institution, send a meeting request, and PSF arranges the meeting once both sides agree.",
      },
      {
        q: "How can I give feedback?",
        a: "Use the feedback button on every page, the Contact page, or email secretariat@psf.org.rw.",
      },
    ],
  },
};
