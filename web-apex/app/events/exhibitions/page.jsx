import PageHero from "@/components/common/PageHero";
import EventCategoryView from "@/components/events/EventCategoryView";

export const metadata = { title: "Exhibitions" };

export default function ExhibitionsPage() {
  return (
    <>
      <PageHero
        title="Exhibitions"
        kicker="Trade Showcases"
        subtitle="PSF exhibitions bring buyers, sellers, and partners under one roof — from sector-specific shows to multi-cluster trade fairs."
        breadcrumb={[
          { label: "Events", href: "/events" },
          { label: "Exhibitions" },
        ]}
      />
      <EventCategoryView
        filters={{ eventType: "exhibition" }}
        intro={
          <p
            style={{
              fontSize: "var(--fs-lg)",
              color: "var(--psf-ink-700)",
              lineHeight: 1.65,
            }}
          >
            PSF runs trade exhibitions across the year, showcasing Rwandan
            products and services to local and international audiences. Members
            receive discounted exhibition rates and priority booth allocation.
          </p>
        }
      />
    </>
  );
}
