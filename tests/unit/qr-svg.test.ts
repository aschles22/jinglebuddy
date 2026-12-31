import { describe, expect, it } from "vitest";
import { pairingQrSvg } from "../../lib/qr-svg";

describe("pairingQrSvg", () => {
  it("renders an SVG QR without embedding the payload in markup attributes", async () => {
    const svg = await pairingQrSvg("https://jinglebuddy.test/parent/pair#v=1&m=kid&r=abc&t=secret-token");
    expect(svg).toContain("<svg");
    expect(svg).toContain("Device pairing QR code");
    expect(svg).not.toContain("secret-token");
  });
});
