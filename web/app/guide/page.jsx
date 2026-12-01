import GuideContent from "./GuideContent";

export const metadata = { title: "Staff guide · PSF Accounts" };

export default function GuidePage() {
  return <main style={{ minHeight: "100vh", background: "var(--bg)" }}><GuideContent /></main>;
}
