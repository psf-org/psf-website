import { notFound, redirect } from "next/navigation";
import { api } from "@/lib/api";
import PageHero from "@/components/common/PageHero";
import Section from "@/components/common/Section";
import Container from "@/components/common/Container";
import RegisterForm from "@/components/events/RegisterForm";
import RegisterQR from "@/components/events/RegisterQR";
import { SITE } from "@/config/site";

export const revalidate = 60;

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const f = await api.eventRegistration(slug).catch(() => null);
  return { title: f ? `Register: ${f.title_en}` : "Register", robots: { index: false } };
}

/** GUIDE-029: /events/<slug>/register: PSF's own registration form (mode "self"), or a redirect to the external form. */
export default async function RegisterPage({ params }) {
  const { slug } = await params;
  let form;
  try {
    form = await api.eventRegistration(slug);
  } catch (e) {
    if (e?.status === 404) notFound();
    throw e;
  }
  if (form.mode === "external" && form.external_url) redirect(form.external_url);
  if (form.mode !== "self") notFound();
  const url = `${SITE.url}/events/${slug}/register`;
  const when = new Date(form.starts_at).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Kigali" });
  return (
    <>
      <PageHero title={`Register: ${form.title_en}`} kicker="Registration" subtitle={[when, form.location_name].filter(Boolean).join(" · ")}
        breadcrumb={[{ label: "Events", href: "/events" }, { label: form.title_en, href: `/events/${slug}` }, { label: "Register" }]} />
      <Section padding="default">
        <Container>
          <div style={{ display: "grid", gap: 28, gridTemplateColumns: "minmax(0, 1fr) auto", alignItems: "start" }} className="reg-page">
            <RegisterForm slug={slug} form={form} />
            <div style={{ textAlign: "center" }}><RegisterQR url={url} size={140} /></div>
          </div>
        </Container>
      </Section>
    </>
  );
}
