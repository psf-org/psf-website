// Staff guide (GUIDE-022): the basics every PSF staff member needs, in plain words. Shown at /guide (no sign-in,
// linked from the setup SMS) and inside the dashboard at /dashboard/help.
import Link from "next/link";
import "./guide.css";

const STEPS = [
  { t: "1. Set your password", d: "Open the link in the SMS from PSF. Type a password of at least 12 characters (letters and a number) twice. The link works once; if it expired, ask PSF IT for a new one." },
  { t: "2. Sign in", d: "Go to accounts.psf.org.rw, type your PSF e-mail and your password. When your browser asks to save the password, accept only on your own phone or computer. Saved passwords must be renewed in February 2027." },
  { t: "3. Check your profile", d: "My space → My profile: photo, phone, short bio. Your name, position and department come from HR; ask HR if they are wrong." },
  { t: "4. Log your work", d: "Work & reports → My work log: add what you did each day (a line is enough). At the end of the month, My reports builds your report from it; submit it to your supervisor." },
  { t: "5. Your cards", d: "My employee card shows your PSF ID with a QR code anyone can check. My business card gives you a card to share by link or QR." },
  { t: "6. Tools", d: "Convert to PDF turns Word, Excel and PowerPoint files into PDFs on PSF's own server." },
];
const FAQ = [
  ["I forgot my password", "Ask PSF IT (super admin or admin). They send you a new link by SMS; nobody else can see your password."],
  ["My account is locked", "After several wrong passwords the account locks for a few minutes. Wait, then try again, or ask PSF IT."],
  ["Someone asks for my password", "Never give it, not even to IT. PSF IT never needs your password to help you."],
  ["Where do I see what I can do?", "The menu on the left only shows what your role allows. If something you need is missing, ask your supervisor."],
];

export default function GuideContent({ inDashboard = false }) {
  return (
    <div className={`sg${inDashboard ? " sg--in" : ""}`}>
      <header className="sg__head">
        <span className="sg__kicker">PSF staff guide</span>
        <h1>Your PSF account in 6 steps</h1>
        <p>accounts.psf.org.rw is PSF's staff platform: your profile, work log and reports, employee card and the website tools.</p>
        {!inDashboard && <Link href="/login" className="sg__cta">Sign in →</Link>}
      </header>
      <ol className="sg__steps">
        {STEPS.map((s) => <li key={s.t}><h2>{s.t}</h2><p>{s.d}</p></li>)}
      </ol>
      <section className="sg__faq">
        <h2>Questions</h2>
        {FAQ.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}
      </section>
      <p className="sg__foot">Help: PSF IT office · toll-free 2233 · <a href="mailto:secretariat@psf.org.rw">secretariat@psf.org.rw</a></p>
    </div>
  );
}
