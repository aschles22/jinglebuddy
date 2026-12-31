import { redirect } from "next/navigation";
import { LandingSplash } from "@/components/landing-splash";
import { safeInternalPath } from "@/lib/supabase/auth-redirect";

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ code?: string; next?: string }>;
}) {
  const { code, next } = await searchParams;
  // Older local emails could land on /?code=... when Auth fell back to the site
  // root. Send that one-time code through the real callback instead of leaving
  // it unused on the homepage.
  if (code) {
    const destination = safeInternalPath(next);
    redirect(`/auth/callback?code=${encodeURIComponent(code)}&next=${encodeURIComponent(destination)}`);
  }

  return <LandingSplash />;
}
