import Image, { getImageProps } from "next/image";
import Link from "next/link";
import { Fraunces } from "next/font/google";

const fraunces = Fraunces({
  subsets: ["latin"],
  display: "swap",
});

const landscapeRoom = getImageProps({
  src: "/landing/room-landscape.jpeg",
  alt: "",
  width: 1344,
  height: 756,
  quality: 75,
  sizes: "100vw",
  loading: "eager",
}).props;

const portraitRoom = getImageProps({
  src: "/landing/room-portrait.jpeg",
  alt: "",
  width: 756,
  height: 1344,
  quality: 75,
  sizes: "100vw",
}).props;

export function LandingSplash() {
  return (
    <main className="relative isolate min-h-svh overflow-hidden bg-landing-cream text-landing-ink">
      <picture
        className="pointer-events-none absolute inset-0 z-0"
      >
        <source
          media="(max-width: 767px)"
          sizes="100vw"
          srcSet={portraitRoom.srcSet}
        />
        <img
          {...landscapeRoom}
          alt=""
          className="h-full w-full object-cover"
        />
      </picture>

      <div className="relative z-10 mx-auto flex min-h-svh w-full max-w-[1600px] flex-col items-center px-4 pb-6 pt-5 text-center sm:px-6 sm:pt-8 lg:pt-10">
        <header className="flex w-full flex-col items-center">
          <h1
            className={`${fraunces.className} text-4xl font-semibold tracking-tight text-landing-cream drop-shadow-md sm:text-5xl lg:text-6xl`}
          >
            JingleBuddy
          </h1>
          <p className="mt-1 text-lg font-semibold text-landing-gold drop-shadow sm:text-xl">
            Small missions. Big Christmas magic.
          </p>
          <h2
            className={`${fraunces.className} mt-5 max-w-3xl text-2xl font-semibold leading-tight text-landing-cream drop-shadow-md sm:text-3xl lg:text-4xl`}
          >
            Make December magical. Make everyday chores an adventure.
          </h2>
          <p className="mt-3 max-w-2xl rounded-lg bg-landing-cream/95 px-4 py-2 text-base leading-relaxed text-landing-ink shadow sm:text-lg">
            Parents assign and approve missions. Kids earn points and unlock a
            shared North Pole adventure.
          </p>
        </header>

        <nav
          aria-label="Choose your JingleBuddy experience"
          className="mt-7 flex w-full flex-col items-center gap-2 md:mt-auto md:flex-row md:items-end md:justify-center md:gap-10"
        >
          <Link
            className="group flex w-full max-w-[17rem] flex-col items-center rounded-xl px-2 pb-1 focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-landing-pine md:max-w-none"
            href="/parent"
          >
            <Image
              alt=""
              className="h-auto w-48 sm:w-56 md:w-64"
              height={768}
              loading="eager"
              sizes="(max-width: 639px) 12rem, (max-width: 767px) 14rem, 16rem"
              src="/landing/gift-grown-ups.png"
              width={768}
            />
            <span className="mt-1 w-full rounded-xl bg-landing-cream px-4 py-3 text-xl font-bold text-landing-pine shadow-md">
              For Grown-Ups
            </span>
          </Link>

          <Link
            className="group flex w-full max-w-[17rem] flex-col items-center rounded-xl px-2 pb-1 focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-landing-pine md:max-w-none"
            href="/kid"
          >
            <Image
              alt=""
              className="h-auto w-40 sm:w-48 md:w-52"
              height={768}
              loading="eager"
              sizes="(max-width: 639px) 10rem, (max-width: 767px) 12rem, 13rem"
              src="/landing/gift-kid-mode.png"
              width={768}
            />
            <span className="mt-1 w-full rounded-xl bg-landing-cream px-4 py-3 text-xl font-bold text-landing-cranberry shadow-md">
              Kid Mode
            </span>
          </Link>
        </nav>

        <p className="mt-4 max-w-full rounded-xl bg-landing-cream/95 px-4 py-3 text-sm font-medium text-landing-ink shadow sm:text-base">
          Early prototype with sample data. No real sign-in, and nothing is
          saved.
        </p>
      </div>
    </main>
  );
}
