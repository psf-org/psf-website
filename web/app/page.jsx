import { redirect } from "next/navigation";
import { cookies } from "next/headers";

export default async function HomePage() {
  const cookieStore = await cookies();
  if (cookieStore.get("psf_refresh")) {
    redirect("/dashboard");
  }
  redirect("/login");
}
