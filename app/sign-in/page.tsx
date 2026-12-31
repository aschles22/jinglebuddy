import Link from "next/link";
import { Heading, Notice, ParentShell, button, card, field, muted, quiet } from "@/components/parent-ui";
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
    <ParentShell
      narrow
      title="Parent sign-in"
      intro="Enter your email address and we’ll send a sign-in link if an account is eligible."
      actions={<Link href="/" className={`${quiet} inline-flex items-center`}>Back to home</Link>}
    >
      {error && <Notice message="" error="That link may be invalid or expired. Request a new one." />}
      <section className={card}>
        <Heading>Sign in by email</Heading>
        <form action="/api/auth/magic-link" method="post" className="mt-4 flex flex-col gap-3">
          <input type="hidden" name="next" value={returnTo} />
          <label htmlFor="email" className="font-semibold">Email address</label>
          <input id="email" name="email" type="email" autoComplete="email" required maxLength={254} defaultValue={defaultEmail} className={field} />
          <button type="submit" className={button}>Email me a sign-in link</button>
        </form>
        <p className={"mt-4 " + muted}>Authentication uses the email address associated with your adult JingleBuddy account.</p>
        <p className="mt-2 text-sm"><Link href="/parent/recovery" className="underline">Forgot parent PIN?</Link></p>
      </section>
    </ParentShell>
  );
}
