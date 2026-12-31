import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { display } from "@/components/fonts";

// Shared look for the grown-up home, using the approved homepage art and palette.
export const field =
  "w-full min-h-11 rounded-xl border border-landing-hearth/50 bg-landing-paper px-3 py-2 text-landing-ink focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-landing-pine";
const base =
  "min-h-11 rounded-xl px-4 py-2 font-semibold focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-landing-pine disabled:cursor-not-allowed disabled:opacity-50";
export const button = `${base} bg-landing-cranberry text-landing-cream shadow-sm enabled:hover:brightness-110`;
export const quiet = `${base} border border-landing-kraft bg-landing-paper text-landing-pine enabled:hover:bg-landing-cream`;
export const card = "rounded-2xl border border-landing-kraft bg-landing-paper p-5 shadow-sm sm:p-6";
export const item = "rounded-xl border border-landing-kraft/70 bg-landing-cream/50 p-4";
export const muted = "text-sm text-landing-hearth";

// A link styled as a secondary button, for moving between grown-up pages.
export function BackHome() {
  return <Link className={`${quiet} inline-flex items-center`} href="/parent">Back to Parent home</Link>;
}

export function Notice({ message, error }: { message: string; error: string }) {
  return (
    <>
      {message && <p role="status" className="rounded-xl border-2 border-landing-pine bg-landing-paper p-3 font-semibold text-landing-pine shadow-lg">{message}</p>}
      {error && <p role="alert" className="rounded-xl border-2 border-landing-cranberry bg-landing-paper p-3 font-semibold text-landing-cranberry shadow-lg">{error}</p>}
    </>
  );
}

export function Heading({ children, id }: { children: ReactNode; id?: string }) {
  return (
    <h2 id={id} className={`${display.className} text-2xl font-semibold text-landing-pine`}>
      {children}
    </h2>
  );
}

export function ParentShell({
  title = "Parent home",
  intro = "Signed in with your adult JingleBuddy account.",
  actions,
  narrow = false,
  helpLink = true,
  children,
}: {
  title?: string;
  intro?: ReactNode;
  actions?: ReactNode;
  narrow?: boolean;
  helpLink?: boolean;
  children: ReactNode;
}) {
  const width = narrow ? "max-w-2xl" : "max-w-4xl";
  return (
    <main className="min-h-screen bg-landing-cream pb-12 text-landing-ink">
      <header className="relative isolate overflow-hidden bg-landing-pine">
        <Image src="/landing/room-landscape.jpeg" alt="" fill sizes="100vw" loading="eager" className="-z-20 object-cover" />
        <div className="absolute inset-0 -z-10 bg-landing-pine/70" />
        <div className={`mx-auto ${width} px-4 pb-14 pt-4 sm:px-6`}>
          {actions && <div className="flex flex-wrap justify-end gap-2">{actions}</div>}
          <div className="mt-4 flex items-center gap-3 sm:gap-5">
            <Image src="/landing/gift-grown-ups.png" alt="" width={768} height={768} sizes="8rem" loading="eager" className="h-auto w-24 shrink-0 sm:w-32" />
            <div>
              <p className="font-semibold text-landing-gold">JingleBuddy · For Grown-Ups</p>
              <h1 className={`${display.className} text-3xl font-semibold text-landing-cream drop-shadow-md sm:text-5xl`}>{title}</h1>
              <p className="mt-1 text-landing-cream">{intro}</p>
            </div>
          </div>
        </div>
      </header>
      <div className={`relative mx-auto -mt-8 ${width} space-y-5 px-4 sm:px-6`}>
        {children}
        {helpLink && (
          <p className="text-center text-sm">
            <Link className="inline-block py-2 font-semibold text-landing-pine underline" href="/faq">Help &amp; FAQ</Link>
          </p>
        )}
      </div>
    </main>
  );
}
