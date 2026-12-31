import { describe, expect, it } from "vitest";
import { pairingQrSvg } from "../../lib/qr-svg";

describe("pairingQrSvg", () => {
  it("renders an SVG QR for a short pairing URL without embedding secrets in markup attributes", () => {
    const svg = pairingQrSvg("http://127.0.0.1:3000/parent?kidRequestId=abc");
    expect(svg).toContain("<svg");
    expect(svg).toContain("Child device pairing QR code");
    expect(svg).not.toContain("kidRequestId=abc");
  });
});
