import { notFound } from "next/navigation";
import { api } from "@/lib/api";
import { SITE } from "@/config/site";
import { eventWhen } from "@/lib/event-dates";
import PosterQR, { PrintButton, ShareKit } from "./PosterQR";
import "./poster.css";

// GUIDE-031: printable A4 poster with a large, sharp (vector) QR code to the event's feedback form.
export const metadata = { title: "Feedback poster", robots: { index: false, follow: false } };
export const revalidate = 300;

export default async function FeedbackPoster({ params }) {
  const { slug } = await params;
  let ev;
  try { ev = await api.event(slug); } catch { notFound(); }
  if (!ev) notFound();
  const url = `${SITE.url}/events/${ev.slug}#feedback`;
  const short = url.replace(/^https?:\/\//, "").replace(/#feedback$/, "");
  return (
    <div className="fposter-wrap">
      <div className="fposter-tools"><PrintButton /> <span>A4 portrait · print at 100 % with background graphics on</span></div>
      {/* GUIDE-031-Fix3: a portrait picture for WhatsApp status / stories, and quick links */}
      <ShareKit url={url} slug={ev.slug} title={ev.title_en || ev.title} when={eventWhen(ev)} venue={ev.venue || ""} short={short} />
      <section className="fposter">
        <header className="fposter__top">
          <img src="/logo/logo-icon.png" alt="PSF" className="fposter__logo" />
          <div><b>Private Sector Federation</b><span>Rwanda</span></div>
        </header>
        <h1 className="fposter__title">How is {ev.title_en || ev.title} going?</h1>
        <p className="fposter__sub">Share your ideas, praise or problems. Scan the code with your phone camera: it takes one minute.</p>
        <p className="fposter__rw">Tanga igitekerezo cyawe: fotora iyi kode ukoresheje telefoni yawe.</p>
        <div className="fposter__qr"><PosterQR url={url} /></div>
        <p className="fposter__url">{short}</p>
        <p className="fposter__meta">{eventWhen(ev)}{ev.venue ? ` · ${ev.venue}` : ""}</p>
        <footer className="fposter__foot"><span className="fposter__o" /><span className="fposter__g" /></footer>
      </section>
    </div>
  );
}
