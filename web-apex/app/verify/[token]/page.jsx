import Image from "next/image";
import Link from "next/link";
import { api } from "@/lib/api";
import "./Verify.css";

export const dynamic = "force-dynamic";
export const metadata = { title: "Verify a PSF staff card", robots: { index: false, follow: false }, referrer: "no-referrer" };

const REASON = { expired: "This card has expired.", revoked: "This card was cancelled by PSF.", lost: "This card was reported lost.", replaced: "This card was replaced by a newer one.", inactive: "This person no longer works at PSF." };

export default async function VerifyPage({ params }) {
  const { token } = await params;
  const r = await api.verifyCard(token).catch(() => null);
  const ok = r?.valid;
  return (
    <div className="verify">
      <div className={`verify__box ${ok ? "is-ok" : "is-bad"}`}>
        <div className="verify__badge" aria-hidden="true">{ok ? "✓" : "!"}</div>
        <h1>{ok ? "Valid PSF staff card" : r ? "This card is not valid" : "Card not found"}</h1>
        {ok ? (
          <>
            {r.photo && <Image src={r.photo} alt="" width={120} height={120} className="verify__photo" />}
            <p className="verify__name">{r.full_name}</p>
            <p>{r.position}{r.department ? ` · ${r.department}` : ""}</p>
            <dl><div><dt>Card</dt><dd>{r.card_number}</dd></div><div><dt>Valid until</dt><dd>{new Date(`${r.expires_on}T12:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}</dd></div></dl>
          </>
        ) : (
          <p>{r ? REASON[r.reason] || "This card is not valid." : "We could not find a card with this code."} If someone shows you this card, contact PSF on <a href="tel:+250788123300">+250 788 123 300</a> or <a href="mailto:secretariat@psf.org.rw">secretariat@psf.org.rw</a>.</p>
        )}
      </div>
      <Link href="/" className="verify__home">Private Sector Federation · psf.org.rw</Link>
    </div>
  );
}
