/**
 * Local QR generation for pairing screens. Uses the founder-approved `qrcode`
 * package. The payload is never sent to a network service.
 */
export async function pairingQrSvg(text: string, sizePx = 196): Promise<string> {
  const QRCode = (await import("qrcode")).default;
  const svg = await QRCode.toString(text, {
    type: "svg",
    errorCorrectionLevel: "M",
    margin: 1,
    width: sizePx,
    color: { dark: "#1b3a2f", light: "#ffffff" },
  });
  return svg.replace(
    "<svg",
    '<svg role="img" aria-label="Device pairing QR code"',
  );
}
