import Link from "next/link";

export default function Home() {
  return (
    <main className="mx-auto max-w-xl p-8">
      <h1 className="text-pine text-3xl font-bold">JingleBuddy</h1>
      <p className="mt-2 text-lg">Small missions. Big Christmas magic.</p>
      <p className="mt-4">Early prototype. Nothing here is saved.</p>
      <nav className="mt-6 flex gap-4">
        <Link className="bg-pine rounded-lg px-4 py-3 text-white" href="/parent">
          Parent Dashboard
        </Link>
        <Link className="bg-cranberry rounded-lg px-4 py-3 text-white" href="/kid">
          Kid Mode
        </Link>
      </nav>
    </main>
  );
}
