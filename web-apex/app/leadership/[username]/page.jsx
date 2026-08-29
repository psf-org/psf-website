function toParagraphs(text) {
  if (!text) return [];
  // Split on blank lines OR single newlines; fall back to the whole text.
  const byBlank = String(text)
    .split(/\n\s*\n/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (byBlank.length > 1) return byBlank;
  return String(text)
    .split(/\n/)
    .map((s) => s.trim())
    .filter(Boolean);
}

import { notFound } from "next/navigation";
import Image from "next/image";
import { api } from "@/lib/api";
import Section from "@/components/common/Section";
import Container from "@/components/common/Container";
import Icon from "@/components/common/Icon";
import { resolveMediaUrl } from "@/lib/media";
import "./Profile.css";

export async function generateMetadata({ params }) {
  const { username } = await params;
  try {
    const p = await api.leader(username);
    return {
      title: `${p.name} — ${p.position || "PSF Leadership"}`,
      description: p.bio || undefined,
    };
  } catch {
    return { title: "Profile" };
  }
}

function isUsable(p) {
  return (
    typeof p === "string" &&
    p.length > 1 &&
    (p.startsWith("/") || p.startsWith("http"))
  );
}
function fmtRange(a, b) {
  const y = (s) => (s ? new Date(s).getFullYear() : null);
  const from = y(a);
  const to = y(b);
  if (!from) return "";
  return to ? `${from} – ${to}` : `${from} – Present`;
}

export default async function LeaderProfile({ params }) {
  const { username } = await params;
  let p;
  try {
    p = await api.leader(username);
  } catch (e) {
    if (e?.status === 404) notFound();
    throw e;
  }

  const photo = resolveMediaUrl(p.photo);
  const s = p.socials || {};

  return (
    <Section padding="default">
      <Container>
        <a href="/leadership" className="prof-back">
          <Icon name="arrowLeft" size={15} /> Back to Leadership
        </a>

        <div className="prof">
          {/* Left: photo + socials */}
          <aside className="prof__aside">
            <div className="prof__photo-wrap">
              {isUsable(photo) ? (
                <Image
                  src={photo}
                  alt={p.name}
                  width={320}
                  height={320}
                  className="prof__photo"
                />
              ) : (
                <div className="prof__photo prof__photo--blank">
                  <Icon name="user" size={72} color="#94a3b8" />
                </div>
              )}
            </div>

            <div className="prof__socials">
              {s.linkedin && (
                <a
                  href={s.linkedin}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="prof__social"
                >
                  <Icon name="linkedin" size={18} /> LinkedIn
                </a>
              )}
              {s.twitter && (
                <a
                  href={s.twitter}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="prof__social"
                >
                  <Icon name="twitter" size={18} /> Twitter / X
                </a>
              )}
              {s.office_email && (
                <a href={`mailto:${s.office_email}`} className="prof__social">
                  <Icon name="mail" size={18} /> {s.office_email}
                </a>
              )}
            </div>
          </aside>

          {/* Right: name, position, bio, timeline */}
          <div className="prof__body">
            <h1 className="prof__name">{p.name}</h1>

            <p className="prof__position">
              {p.title || p.position}
              {p.is_acting && <span className="prof__acting">Acting</span>}
            </p>
            {p.department && <p className="prof__dept">{p.department}</p>}

            {p.bio && (
              <div className="prof__bio">
                <h2 className="prof__h2">About</h2>
                {toParagraphs(p.bio).map((para, i) => (
                  <p key={i}>{para}</p>
                ))}
              </div>
            )}

            {p.timeline?.length > 0 && (
              <div className="prof__timeline">
                <h2 className="prof__h2">Journey</h2>
                <ul className="prof__tl">
                  {p.timeline.map((t, i) => (
                    <li
                      key={i}
                      className={`prof__tl-item${t.is_current ? " prof__tl-item--current" : ""}`}
                    >
                      <span className="prof__tl-dot" />
                      <div className="prof__tl-content">
                        <div className="prof__tl-head">
                          <span className="prof__tl-role">
                            {t.position || "—"}
                          </span>
                          {t.reason_label && (
                            <span className="prof__tl-badge">
                              {t.reason_label}
                            </span>
                          )}
                        </div>
                        {t.department && (
                          <div className="prof__tl-dept">{t.department}</div>
                        )}
                        <div className="prof__tl-range">
                          {fmtRange(t.started_at, t.ended_at)}
                          {t.is_current && (
                            <span className="prof__tl-now"> · Present</span>
                          )}
                        </div>
                        {t.notes && !/user_id/i.test(t.notes) && (
                          <div className="prof__tl-notes">{t.notes}</div>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      </Container>
    </Section>
  );
}
