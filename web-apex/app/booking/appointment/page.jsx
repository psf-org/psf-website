import PageHero from "@/components/common/PageHero";
import Section from "@/components/common/Section";
import Container from "@/components/common/Container";
import Button from "@/components/common/Button";
import Icon from "@/components/common/Icon";
import "../Booking.css";
import { redirect } from "next/navigation";

export const metadata = {
  title: "Book Appointment",
  description:
    "Schedule B2B, B2G, G2B, or G2G meetings with PSF or PSF members.",
};

export default function BookingAppointmentRedirect() {
  redirect("/connect");
};

export default function AppointmentPage() {
  return (
    <>
      <PageHero
        title="Book Appointment"
        kicker="Coming soon"
        subtitle="A dedicated B2B / B2G / G2B / G2G match-making module is under development."
        breadcrumb={[
          { label: "Booking & Register", href: "/booking" },
          { label: "Book Appointment" },
        ]}
      />

      <Section padding="default">
        <Container>
          <div className="bk-appt">
            <div className="bk-appt__hero">
              <Icon name="clock" size={48} color="#f97316" />
              <h2>Launching after PSF Expo</h2>
              <p>
                Our appointment booking module is being built. Once launched,
                visitors and members will be able to schedule meetings directly
                through this platform, with PSF facilitating venue and
                scheduling.
              </p>
            </div>

            <div className="bk-appt__section">
              <h3>What you'll be able to do</h3>
              <ul className="bk-appt__list">
                <li>
                  <strong>B2B</strong> — business-to-business meetings between
                  members and partners
                </li>
                <li>
                  <strong>B2G / G2B</strong> — meetings between business and
                  government counterparts
                </li>
                <li>
                  <strong>G2G</strong> — government-to-government coordination
                  meetings facilitated by PSF
                </li>
                <li>
                  Flexible formats — 1-on-1, 1-on-team, team-on-team, same or
                  different times
                </li>
                <li>
                  Calendar with available slots, taken slots, and PSF-assigned
                  venues
                </li>
                <li>
                  If first-time meeting, see who'll be there (pulled from
                  current exhibitor data when relevant)
                </li>
                <li>
                  Managed by the Director of Advocacy, supporting members, and
                  PSF receptionists
                </li>
              </ul>
            </div>

            <div className="bk-appt__section">
              <h3>In the meantime</h3>
              <p>
                For urgent meeting requests, please reach out via the Contact
                page or call PSF Secretariat directly.
              </p>
            </div>

            <div className="bk-appt__actions">
              <Button
                href="/contact"
                variant="primary"
                size="lg"
                iconRight={<Icon name="arrowRight" size={18} />}
              >
                Contact PSF
              </Button>
              <Button href="/booking" variant="outline" size="lg">
                Back to booking options
              </Button>
            </div>
          </div>
        </Container>
      </Section>
    </>
  );
}
