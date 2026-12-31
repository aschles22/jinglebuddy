"use client";

import { pairingQrSvg } from "@/lib/qr-svg";

export function PairingQr({ value }: { value: string }) {
  const svg = pairingQrSvg(value);
  return (
    <div
      className="inline-block rounded-lg border border-stone-200 bg-white p-2"
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}
