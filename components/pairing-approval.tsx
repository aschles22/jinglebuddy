"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  pairingConfirmationCode,
  parsePairingApprovalInput,
  stripPairingSecretsFromLocation,
  type PairingLinkPayload,
} from "@/lib/pairing-link";
import { BackHome, Heading, Notice, ParentShell, button, card, field, item, muted, quiet } from "@/components/parent-ui";

type Preview = {
  requestId: string;
  displayName: string | null;
  intendedMode: "parent" | "kid";
  expiresAt: string;
  status: string;
  householdId: string;
};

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
      <ParentShell narrow title="Sign in on a trusted parent device" intro="Pairing is approved by a signed-in grown-up.">
        <section className={card}>
          <p>This pairing link does not sign you in or trust this browser. Sign in on a device that is already paired, then scan or paste the link again.</p>
          <Link className={`${button} mt-4 inline-flex items-center`} href="/sign-in?next=%2Fparent%2Fpair">Go to parent sign-in</Link>
        </section>
      </ParentShell>
    );
  }

  if (gate === "untrusted") {
    return (
      <ParentShell narrow title="Use a trusted parent device" intro="Pairing is approved from a paired grown-up device.">
        <section className={card}>
          <p className="mb-4">Email sign-in alone does not pair or trust this browser. Open this approval page on a device that is already paired to the household, then scan the QR code again.</p>
          <BackHome />
        </section>
      </ParentShell>
    );
  }

  return (
    <ParentShell
      narrow
      title="Approve a pairing request"
      intro="Review the server-confirmed device details. The confirmation code should match the code on the requesting device."
      actions={<BackHome />}
    >
      <Notice message={message} error={error} />
      {gate === "loading" && <p role="status" className={card}>Checking this parent device…</p>}
      {!payload && gate === "ready" && (
        <section className={card}>
          <Heading>Add a device</Heading>
          <p className="mt-2">Scan the QR code with this device&apos;s camera, or paste the pairing link.</p>
          <label className="mt-4 block font-semibold" htmlFor="pairing-link-paste">Pairing link</label>
          <textarea id="pairing-link-paste" className={field + " mt-1"} rows={3} value={pasteValue} onChange={(event) => setPasteValue(event.target.value)} />
          <button type="button" className={button + " mt-3"} disabled={busy || !pasteValue.trim()} onClick={applyPaste}>Review pasted link</button>
        </section>
      )}
      {payload && gate === "ready" && (
        <section className={card + " space-y-4"}>
          <Heading>Check the code</Heading>
          <div className="rounded-xl border-2 border-landing-gold bg-landing-cream/60 p-4 text-center">
            <p>
              <strong className={"block " + muted}>Confirmation code:</strong>{" "}
              <span className="text-4xl font-semibold tracking-widest text-landing-pine">{confirmation}</span>
            </p>
          </div>
          <p className={muted}>Requested mode from the link: {payload.mode === "kid" ? "child device" : "parent device"}.</p>
          {!preview && (
            <button type="button" className={button} disabled={busy} onClick={() => void review()}>Review request</button>
          )}
          {preview && (
            <>
              <div className={item}>
                <p><strong>{preview.displayName || (preview.intendedMode === "kid" ? "Child device" : "Parent device")}</strong></p>
                <p className="text-sm">Server-recorded type: {preview.intendedMode === "kid" ? "child device" : "parent device"}.</p>
                <p className={muted}>Household confirmed by the server. Status: {preview.status}. Expires {new Date(preview.expiresAt).toLocaleTimeString()}.</p>
              </div>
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
        </section>
      )}
    </ParentShell>
  );
}
