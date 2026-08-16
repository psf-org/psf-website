import PageHero from "@/components/common/PageHero";
import EventCategoryView from "@/components/events/EventCategoryView";

export const metadata = {
  title: "RITF Expo",
  description:
    "Rwanda International Trade Fair — PSF's flagship annual exhibition.",
};

export default function RitfPage() {
  return (
    <>
      <PageHero
        title="RITF Expo"
        kicker="Rwanda International Trade Fair"
        subtitle="PSF's flagship annual exhibition — bringing together exhibitors, buyers, and investors from across the region."
        breadcrumb={[
          { label: "Events", href: "/events" },
          { label: "RITF Expo" },
        ]}
      />

      <EventCategoryView
        filters={{ series: "ritf-expo" }}
        intro={
          <div
            style={{
              fontSize: "var(--fs-lg)",
              color: "var(--psf-ink-700)",
              lineHeight: 1.65,
            }}
          >
            <p>
              The <strong>Rwanda International Trade Fair (RITF)</strong> is
              PSF's flagship event — held annually in Kigali. RITF brings
              together over 600 exhibitors from across East Africa, COMESA, and
              beyond, attracting hundreds of thousands of visitors.
            </p>
            <p>
              To book an exhibition stand at the next edition, visit our
              dedicated{" "}
              <a
                href={
                  process.env.NEXT_PUBLIC_BOOKING_URL ||
                  "https://booking.psf.org.rw"
                }
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  color: "var(--psf-green-700)",
                  textDecoration: "underline",
                }}
              >
                Stand Booking
              </a>{" "}
              portal.
            </p>
          </div>
        }
      />
    </>
  );
}
