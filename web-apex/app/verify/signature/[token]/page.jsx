import Link from "next/link";
import { api } from "@/lib/api";
import "../../[token]/Verify.css";

export const dynamic = "force-dynamic";
export const metadata = { title: "Verify a signed PSF document", robots: { index: false, follow: false }, referrer: "no-referrer" };

const PURPOSE = { prepared: "Prepared and signed by", reviewed: "Reviewed and signed by", approved: "Approved and signed by" };
const when = (d) => new Date(d).toLocaleString("en-GB", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Kigali" });

export default async function VerifySignature({ params }) {
  const { token } = await params;
  const s = await api.signature(token).catch(() => null);
  const ok = s?.signature_valid && s?.document_unchanged && !s?.key_revoked;
  return (
    <div className="verify">
      <div className={`verify__box ${ok ? "is-ok" : "is-bad"}`}>
        <div className="verify__badge" aria-hidden="true">{ok ? "✓" : "!"}</div>
        <h1>{!s ? "Signature not found" : ok ? "Valid PSF signature" : s.signature_valid ? "Document changed after signing" : "Signature not valid"}</h1>
        {s && (
          <>
            {s.document_title && <p className="verify__name">{s.document_title}</p>}
            <p>{PURPOSE[s.purpose] || "Signed by"} <b>{s.signer_name}</b>{s.signer_title ? `, ${s.signer_title}` : ""}</p>
            <dl>
              <div><dt>Signed</dt><dd>{when(s.signed_at)} (Kigali)</dd></div>
              <div><dt>Signature</dt><dd>{s.signature_valid ? "Cryptographically valid (Ed25519)" : "Does not match"}</dd></div>
              <div><dt>Document</dt><dd>{s.document_unchanged ? "Unchanged since signing" : "Changed after signing"}</dd></div>
              <div><dt>Fingerprint</dt><dd style={{ fontFamily: "monospace", fontSize: 11, wordBreak: "break-all", textAlign: "right" }}>{s.document_sha256}</dd></div>
            </dl>
          </>
        )}
        {!ok && <p style={{ marginTop: 10 }}>If you received this document, ask PSF to confirm it: <a href="mailto:secretariat@psf.org.rw">secretariat@psf.org.rw</a>.</p>}
      </div>
      <Link href="/" className="verify__home">Private Sector Federation · psf.org.rw</Link>
    </div>
  );
}
