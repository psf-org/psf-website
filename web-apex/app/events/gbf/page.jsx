import PageHero from "@/components/common/PageHero";
import EventCategoryView from "@/components/events/EventCategoryView";

export const metadata = {
  title: "GBF",
  description: "Global Business Forum — PSF's premier business policy forum.",
};

export default function GbfPage() {
  return (
    <>
      <PageHero
        title="Global Business Forum (GBF)"
        kicker="Premier Policy Forum"
        subtitle="An annual gathering of business leaders, policymakers, and international partners shaping Rwanda's economic future."
        breadcrumb={[{ label: "Events", href: "/events" }, { label: "GBF" }]}
      />
      <EventCategoryView
        filters={{ series: "gbf" }}
        intro={
          <p
            style={{
              fontSize: "var(--fs-lg)",
              color: "var(--psf-ink-700)",
              lineHeight: 1.65,
            }}
          >
            The <strong>Global Business Forum (GBF)</strong> is PSF's premier
            policy event — a curated gathering of CEOs, ministers, ambassadors,
            and international partners discussing the future of business in
            Rwanda and the region. Past editions have featured keynotes from
            heads of state, multilateral leaders, and industry pioneers.
          </p>
        }
      />
    </>
  );
}
