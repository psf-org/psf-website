import { redirect } from "next/navigation";

// GBF is now one of the business forums managed in the dashboard (Events → Series); old links keep working.
export default function GbfPage() {
  redirect("/events/series/gbf");
}
