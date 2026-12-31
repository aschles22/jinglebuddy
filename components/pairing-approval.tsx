"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  pairingConfirmationCode,
  parsePairingApprovalInput,
  stripPairingSecretsFromLocation,
  type PairingLinkPayload,
} from "@/lib/pairing-link";

type Preview = {
  requestId: string;
  displayName: string | null;
  intendedMode: "parent" | "kid";
  expiresAt: string;
  status: string;
  householdId: string;
};

const field = "w-full rounded-lg border border-stone-400 bg-white px-3 py-2";
const button = "rounded-lg bg-landing-pine px-4 py-2 font-semibold text-landing-cream disabled:opacity-50";
const quiet = "rounded-lg border border-landing-gold bg-white px-4 py-2 font-semibold disabled:opacity-50";

async function postJson(path: string, body: Record<string, unknown>) {
  const response = await fetch(path, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(typeof data.error === "string" ? data.error : "The request could not be completed.");
    Object.assign(error, { status: response.status, code: data.code });
    throw error;
  }
  return data;
}

export function PairingApproval() {
  const [payload, setPayload] = useState<PairingLinkPayload | null>(() => {
    if (typeof window === "undefined") return null;
    return parsePairingApprovalInput(window.location.hash || window.location.href);
  });
  const [pasteValue, setPasteValue] = useState("");
  const [householdId, setHouseholdId] = useState("");
  const [preview, setPreview] = useState<Preview | null>(null);
  const [pin, setPin] = useState("");
  const [needsPin, setNeedsPin] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [gate, setGate] = useState<"loading" | "signed-out" | "untrusted" | "ready">("loading");

  useEffect(() => {
    stripPairingSecretsFromLocation();
  }, []);

  useEffect(() => {
    let active = true;
    void fetch("/api/parent/households", { cache: "no-store" })
      .then(async (response) => {
        if (!active) return;
        if (response.status === 401) {
          setGate("signed-out");
          return;
        }
        const data = await response.json().catch(() => ({}));
        const households = Array.isArray(data.households) ? data.households : [];
        if (!response.ok || households.length === 0) {
          setGate("untrusted");
          return;
        }
        setHouseholdId(households[0].householdId ?? "");
        const devices = await fetch(
          `/api/parent/devices?householdId=${encodeURIComponent(households[0].householdId)}`,
          { cache: "no-store" },
        );
        if (!devices.ok) {
          setGate("untrusted");
          return;
        }
        setGate("ready");
      })
      .catch(() => {
        if (active) setGate("untrusted");
      });
    return () => {
      active = false;
    };
  }, []);

  const confirmation = useMemo(
    () => (payload ? pairingConfirmationCode(payload.requestId) : ""),
    [payload],
  );

  async function review(nextPayload = payload) {
    if (!nextPayload || !householdId) return;
    setBusy(true);
    setError("");
    try {
      const path = nextPayload.mode === "kid"
        ? "/api/parent/devices/kid-pairing-preview"
        : "/api/parent/devices/pairing-preview";
      const data = await postJson(path, {
        householdId,
        requestId: nextPayload.requestId,
        token: nextPayload.token,
      }) as Preview;
      setPreview(data);
      setMessage("Confirm the device details and confirmation code before approving.");
    } catch (cause) {
      setPreview(null);
      setError(cause instanceof Error ? cause.message : "This pairing link could not be verified.");
    } finally {
      setBusy(false);
    }
  }

  async function approve() {
    if (!payload || !preview) return;
    setBusy(true);
    setError("");
    try {
      const path = payload.mode === "kid"
        ? "/api/parent/devices/kid-pairing-approve"
        : "/api/parent/devices/pairing-approve";
      await postJson(path, {
        householdId,
        requestId: preview.requestId,
        token: payload.token,
      });
      setPayload(null);
      setPreview(null);
      setNeedsPin(false);
      setMessage("Approved. The requesting device can now finish pairing.");
    } catch (cause) {
      const code = typeof cause === "object" && cause !== null && "code" in cause
        ? (cause as { code?: string }).code
        : undefined;
      if (code === "step_up_required") {
        setNeedsPin(true);
        setError("Enter the parent PIN to approve this device.");
      } else {
        setError(cause instanceof Error ? cause.message : "Approval failed.");
      }
    } finally {
      setBusy(false);
    }
  }

  async function verifyAndRetry() {
    if (!householdId) return;
    setBusy(true);
    setError("");
    try {
      await postJson("/api/parent/pin/verify", { householdId, pin });
      setPin("");
      setNeedsPin(false);
      await approve();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "PIN verification failed.");
      setBusy(false);
    }
  }

  async function cancel() {
    if (!payload || !householdId) return;
    setBusy(true);
    setError("");
    try {
      await postJson("/api/parent/devices/pairing-cancel", {
        householdId,
        requestId: payload.requestId,
      });
      setPayload(null);
      setPreview(null);
      setMessage("Pairing request cancelled.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The request could not be cancelled.");
    } finally {
      setBusy(false);
    }
  }

  function applyPaste() {
    const parsed = parsePairingApprovalInput(pasteValue);
    if (!parsed) {
      setError("Paste the full pairing link from the other device.");
      return;
    }
    setPayload(parsed);
    setPasteValue("");
    setError("");
    void review(parsed);
  }

  if (gate === "signed-out") {
    return (
      <main className="mx-auto min-h-screen max-w-xl px-5 py-10 text-landing-ink">
        <h1 className="text-3xl font-semibold text-landing-pine">Sign in on a trusted parent device</h1>
        <p className="mt-3">This pairing link does not sign you in or trust this browser. Sign in on a device that is already paired, then scan or paste the link again.</p>
        <Link className="mt-4 inline-block underline" href="/sign-in?next=%2Fparent%2Fpair">Go to parent sign-in</Link>
      </main>
    );
  }

  if (gate === "untrusted") {
    return (
      <main className="mx-auto min-h-screen max-w-xl px-5 py-10 text-landing-ink">
        <h1 className="text-3xl font-semibold text-landing-pine">Use a trusted parent device</h1>
        <p className="mt-3">Email sign-in alone does not pair or trust this browser. Open this approval page on a device that is already paired to the household, then scan the QR code again.</p>
        <Link className="mt-4 inline-block underline" href="/parent">Back to Parent home</Link>
      </main>
    );
  }

  return (
    <main className="mx-auto min-h-screen max-w-xl px-5 py-10 text-landing-ink">
      <h1 className="text-3xl font-semibold text-landing-pine">Approve a pairing request</h1>
      <p className="mt-2">Review the server-confirmed device details. The confirmation code should match the code on the requesting device.</p>
      {gate === "loading" && <p role="status" className="mt-4">Checking this parent device…</p>}
      {!payload && gate === "ready" && (
        <div className="mt-6 space-y-3">
          <p>Scan the QR code with this device&apos;s camera, or paste the pairing link.</p>
          <label className="block font-semibold" htmlFor="pairing-link-paste">Pairing link</label>
          <textarea id="pairing-link-paste" className={field} rows={3} value={pasteValue} onChange={(event) => setPasteValue(event.target.value)} />
          <button type="button" className={button} disabled={busy || !pasteValue.trim()} onClick={applyPaste}>Review pasted link</button>
        </div>
      )}
      {payload && gate === "ready" && (
        <div className="mt-6 space-y-3 rounded-xl border border-stone-300 bg-white p-5">
          <p><strong>Confirmation code:</strong> {confirmation}</p>
          <p className="text-sm">Requested mode from the link: {payload.mode === "kid" ? "child device" : "parent device"}.</p>
          {!preview && (
            <button type="button" className={button} disabled={busy} onClick={() => void review()}>Review request</button>
          )}
          {preview && (
            <>
              <p><strong>{preview.displayName || (preview.intendedMode === "kid" ? "Child device" : "Parent device")}</strong></p>
              <p className="text-sm">Server-recorded type: {preview.intendedMode === "kid" ? "child device" : "parent device"}.</p>
              <p className="text-sm">Household confirmed by the server. Status: {preview.status}. Expires {new Date(preview.expiresAt).toLocaleTimeString()}.</p>
              {needsPin && (
                <div className="space-y-2">
                  <label className="block font-semibold" htmlFor="pair-step-up-pin">Parent PIN</label>
                  <input id="pair-step-up-pin" className={field} type="password" inputMode="numeric" autoComplete="off" maxLength={12} value={pin} onChange={(event) => setPin(event.target.value.replace(/\D/g, ""))} />
                  <button type="button" className={button} disabled={busy || !/^\d{6,12}$/.test(pin)} onClick={() => void verifyAndRetry()}>Verify PIN and approve</button>
                </div>
              )}
              <div className="flex flex-wrap gap-2">
                <button type="button" className={button} disabled={busy || preview.status !== "pending" || needsPin} onClick={() => void approve()}>Approve device</button>
                <button type="button" className={quiet} disabled={busy} onClick={() => void cancel()}>Cancel request</button>
              </div>
            </>
          )}
        </div>
      )}
      {message && <p role="status" className="mt-4 text-landing-pine">{message}</p>}
      {error && <p role="alert" className="mt-4 text-landing-cranberry">{error}</p>}
      <p className="mt-6 text-sm"><Link className="underline" href="/parent">Back to Parent home</Link></p>
    </main>
  );
}
