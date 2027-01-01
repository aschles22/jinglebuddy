import Link from "next/link";
import { redirect } from "next/navigation";
import { ParentShell, card, quiet } from "@/components/parent-ui";
import { getAuthenticatedAdult } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function AuthCompletePage() {
  const user = await getAuthenticatedAdult();
  if (!user) redirect("/sign-in?error=link-invalid");

  return (
    <ParentShell
      narrow
      title="Email verified"
      intro="Your adult Supabase Auth session is active."
      actions={<Link href="/" className={`${quiet} inline-flex items-center`}>Back to home</Link>}
    >
      <section className={card}>
        <p>This does not create household membership, pair a device, set a parent PIN, or grant access to household data.</p>
        <form action="/api/auth/sign-out" method="post" className="mt-4">
          <button type="submit" className={quiet}>Sign out</button>
        </form>
      </section>
    </ParentShell>
  );
}
