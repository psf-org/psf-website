import PageHero from "@/components/common/PageHero";
import { api } from "@/lib/api";
import SeriesView from "@/components/events/SeriesView";
import { SITE } from "@/config/site";

export const metadata = {
  title: "RITF Expo",
  description:
    "Rwanda International Trade Fair — PSF's flagship annual exhibition.",
};

export const revalidate = 120;

export default async function RitfPage({ searchParams }) {
  const sp = (await searchParams) || {};
  const page = Math.max(1, parseInt(sp.page, 10) || 1);
  const data = await api.eventSeriesPage("ritf-expo", page).catch(() => null);
  const cta = SITE.portals.booking.live
    ? { href: SITE.portals.booking.url, label: "Book a stand" }
    : { href: "/contact", label: "Contact the Expo Secretariat" };
  return (
    <>
      <PageHero
        title="RITF Expo"
        kicker="Rwanda International Trade Fair"
        subtitle="PSF's annual international trade fair in Kigali, held since 1998."
        breadcrumb={[
          { label: "Events", href: "/events" },
          { label: "RITF Expo" },
        ]}
      />

      <SeriesView
        data={data || { series: { name: "RITF Expo", short_name: "RITF Expo" }, upcoming: [], past: [] }}
        basePath="/events/ritf-expo"
        cta={cta}
        intro={
          <div
            style={{
              fontSize: "var(--fs-lg)",
              color: "var(--psf-ink-700)",
              lineHeight: 1.65,
            }}
          >
            <p>
              The <strong>Rwanda International Trade Fair</strong> is the largest event in the country, organised by
              PSF every year since 1998. It attracts hundreds of local and foreign exhibitors from Africa, Asia, Europe
              and America.
            </p>
            <p>
              Over the years it has become a strategic way for companies from around the world to enter the Rwandan
              market, through business-to-business and business-to-government meetings. The three-week fair showcases
              ICT, banking and finance, agribusiness, arts and crafts, infrastructure, automotive and general trade.
            </p>
            <p>
              {SITE.portals.booking.live ? (
                <>Book a stand for the next edition on the <a href={SITE.portals.booking.url} target="_blank" rel="noopener noreferrer" style={{ color: "var(--psf-green-700)", textDecoration: "underline" }}>Expo stand booking</a> site.</>
              ) : (
                <>To exhibit at the next edition, <a href="/contact" style={{ color: "var(--psf-green-700)", textDecoration: "underline" }}>contact the Expo Secretariat</a>.</>
              )}
            </p>
          </div>
        }
      />
    </>
  );
}
