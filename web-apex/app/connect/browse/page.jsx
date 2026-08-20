import { api } from "@/lib/api";
import PageHero from "@/components/common/PageHero";
import Section from "@/components/common/Section";
import Container from "@/components/common/Container";
import BrowseClient from "./BrowseClient";
import "../Connect.css";

export const metadata = {
  title: "Browse businesses — Business Connect",
  description:
    "Search and filter businesses by sector, country, and what they offer.",
};

export default async function BrowsePage({ searchParams }) {
  const sp = await searchParams;
  const initialSector = sp?.sector ? Number(sp.sector) : null;
  const initialCountry = sp?.country || "";

  const [sectors, countries, first] = await Promise.all([
    api.connectSectors().catch(() => []),
    api.connectCountries().catch(() => ({ countries: [] })),
    api
      .connectProfiles({
        sectorId: initialSector || undefined,
        country: initialCountry || undefined,
        size: 24,
      })
      .catch(() => ({ items: [], total: 0, pages: 0 })),
  ]);

  return (
    <>
      <PageHero
        title="Browse businesses"
        kicker="Business Connect"
        subtitle="Filter by sector, country, or what a business is looking for."
        breadcrumb={[
          { label: "Business Connect", href: "/connect" },
          { label: "Browse" },
        ]}
      />
      <Section padding="default">
        <Container>
          <BrowseClient
            sectors={sectors || []}
            countries={countries.countries || []}
            initial={first}
            initialSector={initialSector}
            initialCountry={initialCountry}
          />
        </Container>
      </Section>
    </>
  );
}
