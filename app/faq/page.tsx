import type { Metadata } from "next";
import Link from "next/link";
import { display } from "@/components/fonts";
import { Frame, Room, Wordmark } from "@/components/room";
import { FAQ } from "@/lib/faq";

export const metadata: Metadata = { title: "Help & FAQ · JingleBuddy (prototype)" };

export default function FaqPage() {
  return (
    <Room>
      <Wordmark />
      <Frame className="mt-3 max-w-3xl">
        <h1 className={`${display.className} text-landing-pine text-center text-3xl font-semibold`}>Help &amp; FAQ</h1>
        <p className="text-center">Answers for grown-ups.</p>
        <hr className="border-landing-gold mx-auto my-4 w-32" />

        <nav aria-label="FAQ topics">
          <ul className="flex flex-wrap justify-center gap-2">
            {FAQ.map((section) => (
              <li key={section.id}>
                <a href={`#${section.id}`} className="border-landing-gold inline-block rounded-lg border-2 bg-white/70 px-3 py-2 font-semibold">
                  {section.title}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        {FAQ.map((section) => (
          <section key={section.id} id={section.id} aria-labelledby={`${section.id}-title`} className="mt-6 scroll-mt-4">
            <h2 id={`${section.id}-title`} className={`${display.className} text-landing-pine text-2xl font-semibold`}>{section.title}</h2>
            <div className="mt-2 space-y-2">
              {section.items.map(({ q, a }) => (
                <details key={q} className="border-landing-gold group rounded-xl border-2 bg-white/70">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 font-semibold [&::-webkit-details-marker]:hidden">
                    {q}
                    <span aria-hidden="true" className="text-landing-cranberry text-2xl leading-none group-open:rotate-45">+</span>
                  </summary>
                  <p className="px-4 pb-3">{a}</p>
                </details>
              ))}
            </div>
          </section>
        ))}

        <p className="mt-6 text-center">
          <Link className="underline" href="/">← Back to Home</Link>
          <span aria-hidden="true"> · </span>
          <Link className="underline" href="/parent">For Grown-Ups</Link>
        </p>
      </Frame>
    </Room>
  );
}
