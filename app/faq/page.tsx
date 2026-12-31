import type { Metadata } from "next";
import Link from "next/link";
import { Heading, ParentShell, card, quiet } from "@/components/parent-ui";
import { FAQ } from "@/lib/faq";

export const metadata: Metadata = { title: "Help & FAQ · JingleBuddy (prototype)" };

const action = `${quiet} inline-flex items-center`;

export default function FaqPage() {
  return (
    <ParentShell
      narrow
      title="Help & FAQ"
      intro="Answers for grown-ups."
      helpLink={false}
      actions={
        <>
          <Link className={action} href="/">Back to Home</Link>
          <Link className={action} href="/parent">Parent home</Link>
        </>
      }
    >
      <nav aria-label="FAQ topics" className={card}>
        <ul className="flex flex-wrap justify-center gap-2">
          {FAQ.map((section) => (
            <li key={section.id}>
              <a href={`#${section.id}`} className={action}>{section.title}</a>
            </li>
          ))}
        </ul>
      </nav>

      {FAQ.map((section) => (
        <section key={section.id} id={section.id} aria-labelledby={`${section.id}-title`} className={`${card} scroll-mt-4`}>
          <Heading id={`${section.id}-title`}>{section.title}</Heading>
          <div className="mt-3 space-y-2">
            {section.items.map(({ q, a }) => (
              <details key={q} className="group rounded-xl border border-landing-kraft/70 bg-landing-cream/50">
                <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 rounded-xl px-4 py-3 font-semibold focus-visible:outline-3 focus-visible:outline-landing-pine [&::-webkit-details-marker]:hidden">
                  {q}
                  <span aria-hidden="true" className="text-2xl leading-none text-landing-cranberry group-open:rotate-45">+</span>
                </summary>
                <p className="px-4 pb-4">{a}</p>
              </details>
            ))}
          </div>
        </section>
      ))}
    </ParentShell>
  );
}
