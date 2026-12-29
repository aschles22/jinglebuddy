import { getImageProps } from "next/image";
import { display } from "./fonts";

const shared = { alt: "", quality: 75, sizes: "100vw" };
const landscape = getImageProps({ ...shared, src: "/landing/room-landscape.jpeg", width: 1344, height: 756, loading: "eager" }).props;
const portrait = getImageProps({ ...shared, src: "/landing/room-portrait.jpeg", width: 756, height: 1344 }).props;

/** The storybook room behind the Kid Mode and grown-up screens. */
export function Room({ children }: { children: React.ReactNode }) {
  return (
    <main className="text-landing-ink relative isolate min-h-svh px-3 py-6">
      <picture className="pointer-events-none fixed inset-0 -z-10">
        <source media="(max-width: 767px)" sizes="100vw" srcSet={portrait.srcSet} />
        <img {...landscape} alt="" className="h-full w-full object-cover" />
      </picture>
      {children}
    </main>
  );
}

export function Wordmark() {
  return <p className={`${display.className} text-landing-cream text-center text-4xl font-semibold drop-shadow-md sm:text-5xl`}>JingleBuddy</p>;
}

const corners = ["top-1 left-1", "top-1 right-1 -scale-x-100", "bottom-1 left-1 -scale-y-100", "bottom-1 right-1 -scale-100"];

/** Cream card with a double gold border and holly in the corners. */
export function Frame({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`bg-landing-cream relative mx-auto rounded-2xl p-2 shadow-2xl ${className}`}>
      <div className="border-landing-gold outline-landing-gold/60 rounded-xl border-2 px-4 py-6 outline-1 -outline-offset-6 sm:px-10">{children}</div>
      {corners.map((corner) => (
        <svg key={corner} aria-hidden="true" viewBox="0 0 40 40" className={`absolute h-9 w-9 ${corner}`}>
          <path d="M10 10Q24 2 38 8Q30 10 30 15Q22 12 10 10ZM10 10Q2 24 8 38Q10 30 15 30Q12 22 10 10Z" fill="#1e4d3b" />
          <circle cx="9" cy="9" r="4" fill="#a62c2b" />
          <circle cx="16" cy="8" r="3" fill="#a62c2b" />
          <circle cx="8" cy="16" r="3" fill="#a62c2b" />
        </svg>
      ))}
    </div>
  );
}
