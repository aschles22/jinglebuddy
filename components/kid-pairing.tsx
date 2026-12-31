"use client";

import { useEffect, useState } from "react";
import { PairingQr } from "@/components/pairing-qr";
import { buildPairingApprovalUrl, pairingConfirmationCode } from "@/lib/pairing-link";

const field = "w-full rounded-lg border border-stone-400 bg-white px-3 py-2";
const button = "rounded-lg bg-landing-cranberry px-4 py-2 font-semibold text-white disabled:opacity-50";
const quiet = "rounded-lg border border-landing-gold bg-white px-4 py-2 font-semibold disabled:opacity-50";

function getInstallationId() {
  const key = "jb_kid_installation_id";
  const saved = window.localStorage.getItem(key);
  if (saved && /^[A-Za-z0-9_-]{40,64}$/.test(saved)) return saved;
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  const binary = Array.from(bytes, (value) => String.fromCharCode(value)).join("");
  const generated = btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
  window.localStorage.setItem(key, generated);
  return generated;
}

export function KidPairing({ initialDisconnected = false }: { initialDisconnected?: boolean }) {
  const [displayName, setDisplayName] = useState("Kid device");
  const [pairing, setPairing] = useState<{ requestId: string; token: string; expiresAt: string } | null>(null);
  const [paired, setPaired] = useState(false);
  const [disconnected, setDisconnected] = useState(initialDisconnected);
  const [repairing, setRepairing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [now, setNow] = useState(() => Date.now());
  const [copied, setCopied] = useState("");

  useEffect(() => {
    void fetch("/api/kid/device-context", { method: "POST", cache: "no-store" })
      .then(async (response) => {
        const data = await response.json().catch(() => ({}));
        if (response.ok) setPaired(true);
        else if (data.disconnected === true) setDisconnected(true);
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    if (!pairing) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [pairing]);

  async function copy(label: string, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(`${label} copied.`);
    } catch {
      setCopied(`Could not copy ${label.toLowerCase()}. Select the text and copy it yourself.`);
    }
  }

  async function requestPairing() {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/kid/pairing-request", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          installationId: getInstallationId(),
          displayName: displayName.trim() || "Kid device",
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not create pairing request");
      setPairing({ requestId: data.requestId, token: data.token, expiresAt: data.expiresAt });
      setMessage("Ask a grown-up to scan this code with their trusted parent device camera, or copy the pairing link.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Pairing request failed");
    } finally {
      setBusy(false);
    }
  }

  async function claim() {
    if (!pairing) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/kid/pairing-claim", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token: pairing.token }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Not approved yet");
      setMessage("Paired! Refreshing…");
      window.location.reload();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Claim failed");
    } finally {
      setBusy(false);
    }
  }

  if (disconnected && !repairing) {
    return (
      <section className="mx-auto max-w-md rounded-xl border border-landing-gold bg-white/90 p-5 text-left">
        <h2 className="text-xl font-semibold text-landing-pine">This device was disconnected</h2>
        <p className="mt-2 text-sm">A grown-up removed this Kid Mode device. The old credential stays invalid. Start a new pairing request, then ask a grown-up on a trusted parent device to approve it.</p>
        <button type="button" className={button + " mt-4"} onClick={() => setRepairing(true)}>Start a new pairing request</button>
      </section>
    );
  }

  if (paired) {
    return (
      <section className="mx-auto max-w-md rounded-xl border border-landing-gold bg-white/90 p-5 text-left">
        <h2 className="text-xl font-semibold text-landing-pine">This device is paired</h2>
        <p className="mt-2 text-sm">A grown-up already approved this Kid Mode device. Pairing setup is hidden until the device is revoked.</p>
      </section>
    );
  }

  const pairingUrl = pairing
    ? buildPairingApprovalUrl(window.location.origin, {
      mode: "kid",
      requestId: pairing.requestId,
      token: pairing.token,
    })
    : "";
  const expired = pairing ? Date.parse(pairing.expiresAt) <= now : false;
  const confirmation = pairing ? pairingConfirmationCode(pairing.requestId) : "";

  return (
    <section className="mx-auto max-w-md rounded-xl border border-landing-gold bg-white/90 p-5 text-left">
      <h2 className="text-xl font-semibold text-landing-pine">{disconnected ? "Pair this device again" : "Pair this device"}</h2>
      {disconnected && <p className="mt-2 text-sm">This device was disconnected. A new request still needs approval from a trusted parent device and a fresh parent PIN check.</p>}
      <p className="mt-2 text-sm">Ask a grown-up to open the camera on a trusted parent device and scan this code. The request expires in 5 minutes. JingleBuddy does not use the camera on this screen.</p>
      <label className="mt-4 block font-semibold" htmlFor="kid-device-name">Device name</label>
      <input id="kid-device-name" className={field + " mt-1"} maxLength={80} value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
      <button type="button" className={button + " mt-4"} disabled={busy} onClick={requestPairing}>Create pairing request</button>
      {pairing && (
        <div className="mt-4 space-y-3 rounded-lg border border-stone-200 p-3">
          <PairingQr value={pairingUrl} />
          <p className="font-semibold">Confirmation code</p>
          <p className="text-2xl tracking-widest" aria-live="polite">{confirmation}</p>
          <p className="text-sm text-stone-600">The grown-up should see the same code on their approval screen.</p>
          <button type="button" className={quiet} onClick={() => void copy("Pairing link", pairingUrl)}>Copy pairing link</button>
          <p className="font-semibold">Request ID (fallback)</p>
          <input readOnly className={field} value={pairing.requestId} />
          <button type="button" className={quiet} onClick={() => void copy("Request ID", pairing.requestId)}>Copy request ID</button>
          <p className="font-semibold">One-time pairing token (fallback)</p>
          <input readOnly className={field} value={pairing.token} />
          <button type="button" className={quiet} onClick={() => void copy("Pairing token", pairing.token)}>Copy pairing token</button>
          <p className="text-xs text-stone-500">
            {expired ? "This request has expired. Create a new one." : `Expires ${new Date(pairing.expiresAt).toLocaleTimeString()}`}
          </p>
          <p className="break-all text-xs text-stone-600">Pairing link: {pairingUrl}</p>
          {copied && <p role="status" className="text-sm">{copied}</p>}
          <button type="button" className={button} disabled={busy || expired} onClick={claim}>Check if approved</button>
        </div>
      )}
      {message && <p className="mt-3 text-sm text-landing-pine">{message}</p>}
      {error && <p className="mt-3 text-sm text-landing-cranberry">{error}</p>}
    </section>
  );
}
