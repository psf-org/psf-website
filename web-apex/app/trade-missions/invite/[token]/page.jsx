import { notFound } from "next/navigation";
import { api } from "@/lib/api";
import MissionDetail from "@/components/trade-missions/MissionDetail";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Trade mission invitation",
  robots: { index: false, follow: false, nocache: true },
  referrer: "no-referrer",
};

export default async function TradeMissionInvitePage({ params }) {
  const { token } = await params;
  let m;
  try {
    m = await api.tradeMissionInvite(token);
  } catch (e) {
    if (e.status === 404) notFound();
    throw e;
  }
  return <MissionDetail m={m} token={token} />;
}
