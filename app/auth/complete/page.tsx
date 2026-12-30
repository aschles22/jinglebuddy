import Link from "next/link";
import { redirect } from "next/navigation";
import { display } from "@/components/fonts";
import { getAuthenticatedAdult } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function AuthCompletePage() {
  const user = await getAuthenticatedAdult();
  if (!user) redirect("/sign-in?error=link-invalid");

  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col justify-center px-6 py-12 text-landing-ink">
      <h1 className={`${display.className} text-3xl font-semibold text-landing-pine`}>Email verified</h1>
      <p className="mt-3">Your adult Supabase Auth session is active.</p>
      <p className="mt-3 text-sm">This does not create household membership, pair a device, set a parent PIN, or grant access to household data. The existing dashboard remains a fictional-data prototype.</p>
      <form action="/api/auth/sign-out" method="post" className="mt-5">
        <button type="submit" className="rounded-lg border border-landing-pine px-4 py-2 font-semibold">Sign out</button>
      </form>
      <Link href="/" className="mt-4 underline">Back to home</Link>
    </main>
  );
}
