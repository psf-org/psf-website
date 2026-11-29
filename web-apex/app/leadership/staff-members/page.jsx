import { api } from "@/lib/api";
import PageHero from "@/components/common/PageHero";
import Section from "@/components/common/Section";
import Container from "@/components/common/Container";
import StaffDirectory from "@/components/leadership/StaffDirectory";
import "./StaffMembers.css";
export const metadata = { title: "Staff Members" };
export const revalidate = 60;
export default async function StaffMembersPage() {
const data = await api.leadership().catch(() => ({ staff: { groups: [] } }));
const groups = data.staff?.groups || [];
return (
<>
<PageHero
title="Staff Members"
kicker="Our Team"
subtitle="The professionals delivering PSF's mission across departments and regions."
breadcrumb={[
{ label: "Leadership", href: "/leadership" },
{ label: "Staff Members" },
]}
/>
<Section padding="default">
<Container>
{groups.length === 0 ? (
<p style={{ textAlign: "center", color: "var(--psf-ink-500)" }}>
Team directory coming soon.
</p>
) : (
<StaffDirectory groups={groups} />
)}
</Container>
</Section>
</>
);
}
