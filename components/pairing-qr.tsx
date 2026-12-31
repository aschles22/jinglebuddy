"use client";

import { useEffect, useState } from "react";
import { pairingQrSvg } from "@/lib/qr-svg";

export function PairingQr({ value }: { value: string }) {
  const [svg, setSvg] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    void pairingQrSvg(value)
      .then((markup) => {
        if (active) setSvg(markup);
      })
      .catch(() => {
        if (active) setError("The QR code could not be drawn. Copy the pairing link instead.");
      });
    return () => {
      active = false;
    };
  }, [value]);

  if (error) return <p className="text-sm text-landing-cranberry">{error}</p>;
  if (!svg) return <p className="text-sm text-stone-600">Preparing QR code…</p>;
  return (
    <div
      className="inline-block rounded-lg border border-stone-200 bg-white p-2"
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}
