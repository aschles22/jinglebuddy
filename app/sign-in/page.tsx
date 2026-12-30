import Link from "next/link";
import { display } from "@/components/fonts";
import { safeInternalPath } from "@/lib/supabase/auth-redirect";
import { getLocalParentSignInEmail } from "@/lib/supabase/sign-in-default";

export const dynamic = "force-dynamic";

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; next?: string }>;
}) {
  const { error, next } = await searchParams;
  const returnTo = safeInternalPath(next);
  const defaultEmail = getLocalParentSignInEmail();

  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col justify-center px-6 py-12 text-landing-ink">
      <h1 className={`${display.className} text-3xl font-semibold text-landing-pine`}>Parent sign-in</h1>
      <p className="mt-3">Enter your email address and we’ll send a sign-in link if an account is eligible.</p>
      {error && <p role="alert" className="mt-4 text-landing-cranberry">That link may be invalid or expired. Request a new one.</p>}
      <form action="/api/auth/magic-link" method="post" className="mt-6 flex flex-col gap-3">
        <input type="hidden" name="next" value={returnTo} />
        <label htmlFor="email" className="font-semibold">Email address</label>
        <input id="email" name="email" type="email" autoComplete="email" required maxLength={254} defaultValue={defaultEmail} className="rounded-lg border border-stone-400 bg-white px-3 py-3" />
        <button type="submit" className="rounded-lg bg-landing-pine px-4 py-3 font-semibold text-landing-cream">Email me a sign-in link</button>
      </form>
      <p className="mt-5 text-sm">Authentication uses the email address associated with your adult JingleBuddy account.</p>
      <p className="mt-3 text-sm"><Link href="/parent/recovery" className="underline">Forgot parent PIN?</Link></p>
      <Link href="/" className="mt-4 underline">Back to home</Link>
    </main>
  );
}
