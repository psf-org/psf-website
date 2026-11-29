import TopicPage from "@/components/common/TopicPage";

export const metadata = {
  title: "Copyright and use of content",
  description: "Who owns the content of psf.org.rw, what you may share, and how to ask for permission or report misuse.",
};

const BODY = `## Who owns the content
Text, photos, videos, posters, publications, data and the design of psf.org.rw belong to the Private Sector Federation (PSF) or to the partners and members who allowed PSF to use them. They are protected under Rwanda's Law n° 055/2024 of 20/06/2024 on the Protection of Intellectual Property and the international agreements Rwanda has joined.

## What you may do without asking
- Share links to any page of psf.org.rw.
- Share PSF posters and news images as downloaded from this site, unchanged, with the psf.org.rw mark visible.
- Quote short passages from PSF articles and publications with credit: "Source: Private Sector Federation, psf.org.rw".
- Use PSF publications for personal study, research or teaching.

## What needs PSF's written permission
- Changing, cropping or removing the psf.org.rw mark from posters and images.
- Selling, printing for sale or reusing PSF content in advertising.
- Republishing full articles, reports or photo sets.
- Using the PSF name, logo or cluster names in a way that suggests PSF endorses you, your product or your event.

## The PSF name and logo
The name "Private Sector Federation", the acronym "PSF" and the PSF logo identify the federation. Members may show that they are PSF members using the wording "Member of the Private Sector Federation". Any other use of the logo needs approval from PSF Communications.

## Photos of people
People shown in PSF photos agreed to appear in PSF communications. Do not reuse their image for other purposes. If you appear in a photo and want it removed, write to us and we will act promptly.

## What you send to PSF
When you send feedback, a testimonial or a success story, you allow PSF to read it, answer it and, for testimonials and stories you agreed to publish, show it on PSF channels with your name or organisation. You can ask PSF to remove a published testimonial at any time.

## Staff cards and signed documents
PSF staff cards and digitally signed documents carry a verification code. Producing or altering them is forgery. Anyone can check a card or a signature on psf.org.rw.

## Ask for permission or report misuse
Write to secretariat@psf.org.rw with the subject "Copyright", describe the content and how you want to use it, or where you saw it misused. Call +250 788 123 300 for urgent cases.`;

export default function CopyrightPage() {
  return (
    <TopicPage kicker="Legal" title="Copyright and use of content" lead="What belongs to PSF, what you may share freely, and how to ask for permission."
      breadcrumb={[{ label: "Copyright" }]} markdown={BODY}
      facts={[{ label: "Owner", value: "Private Sector Federation" }, { label: "Permissions", value: "secretariat@psf.org.rw" }]}
      related={[{ label: "Contact PSF", href: "/contact" }, { label: "Terms", href: "/terms" }]} />
  );
}
