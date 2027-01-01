import Link from "next/link";
import { ParentShell, card, muted, quiet } from "@/components/parent-ui";

export default function CheckEmailPage() {
  return (
    <ParentShell narrow title="Check your email" intro="One more step to finish signing in.">
      <section className={card}>
        <p>If the address is registered and eligible, a sign-in link is on its way. The link may take a moment to arrive.</p>
        <p className={"mt-3 " + muted}>This sign-in does not by itself pair a device or grant household access.</p>
        <Link href="/sign-in" className={`${quiet} mt-4 inline-flex items-center`}>Return to sign-in</Link>
      </section>
    </ParentShell>
  );
}
