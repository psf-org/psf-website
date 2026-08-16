import PageHero from "@/components/common/PageHero";
import Section from "@/components/common/Section";
import Container from "@/components/common/Container";
import ContentArticle from "@/components/common/ContentArticle";

export const metadata = {
  title: "Terms of Service",
  description: "PSF Rwanda Terms of Service.",
};

const TERMS_MARKDOWN = `
**Effective date:** *[To be set on publish]*

Welcome to **psf.org.rw**. By using this website you agree to these Terms of Service.

## Use of the site

You agree to use the site for lawful purposes only. You will not:

- Attempt to access non-public areas or other users' accounts.
- Scrape, mine, or use automated tools to harvest content without permission.
- Upload or transmit malicious code, spam, or unlawful content.
- Misrepresent your identity in submissions to PSF.

## Content ownership

All content on psf.org.rw — text, images, logos, code — is owned by PSF or its licensors. You may share publicly available content for non-commercial purposes with proper attribution. Commercial reuse requires written permission.

## User submissions

When you submit content (feedback, testimonials, comments, applications), you grant PSF a non-exclusive, royalty-free licence to use, edit, and publish it for PSF's lawful purposes. PSF reserves the right to moderate or remove submissions that violate these Terms.

## Third-party links

Our site links to subsidiary PSF sites (Members Portal, Stand Booking, BRC, Financing Gateway, Accounts Center) and external partner sites. We are not responsible for the content or practices of third-party sites — review their terms separately.

## Disclaimer

The site is provided "as is". While we strive for accuracy, PSF makes no warranties about the completeness, reliability, or accuracy of information on the site. Use of the site is at your own risk.

## Limitation of liability

To the maximum extent permitted by Rwandan law, PSF is not liable for any indirect, incidental, or consequential damages arising from your use of the site.

## Changes

We may update these Terms. Continued use after changes constitutes acceptance.

## Governing law

These Terms are governed by the laws of the **Republic of Rwanda**. Disputes are subject to the exclusive jurisdiction of the courts of Rwanda.

## Contact

Questions about these Terms: **secretariat@psf.org.rw**.
`;

export default function TermsPage() {
  return (
    <>
      <PageHero
        title="Terms of Service"
        kicker="Legal"
        breadcrumb={[{ label: "Terms" }]}
      />
      <Section padding="default">
        <Container>
          <div style={{ maxWidth: 820, margin: "0 auto" }}>
            <ContentArticle markdown={TERMS_MARKDOWN} />
          </div>
        </Container>
      </Section>
    </>
  );
}
