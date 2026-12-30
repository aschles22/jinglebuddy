import Link from "next/link";
import { display } from "@/components/fonts";

export default function CheckEmailPage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col justify-center px-6 py-12 text-landing-ink">
      <h1 className={`${display.className} text-3xl font-semibold text-landing-pine`}>Check your email</h1>
      <p className="mt-3">If the address is registered and eligible, a sign-in link is on its way. The link may take a moment to arrive.</p>
      <p className="mt-3 text-sm">This is a local authentication foundation. It does not connect an account to a household or unlock the prototype dashboard.</p>
      <Link href="/sign-in" className="mt-5 underline">Return to sign-in</Link>
    </main>
  );
}
