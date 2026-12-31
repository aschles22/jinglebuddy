"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { BackHome, Heading, Notice, ParentShell, button, card, field, item, muted, quiet } from "@/components/parent-ui";

type RecoveryRequest = {
  requestId: string;
  createdAt: string;
  expiresAt: string;
  requestingDeviceName?: string | null;
};
type Notification = { event: string; requestId: string | null; occurredAt: string };
type HouseholdOption = { householdId: string; label: string };

async function post(path: string, body: Record<string, string>) {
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

export function ParentPinRecovery({ initialMode = "request" }: { initialMode?: "request" | "approve" }) {
  const [householdId, setHouseholdId] = useState("");
  const [households, setHouseholds] = useState<HouseholdOption[]>([]);
  const [householdsLoading, setHouseholdsLoading] = useState(true);
  const [authRequired, setAuthRequired] = useState(false);
  const [mode, setMode] = useState<"request" | "approve">(initialMode);
  const [requests, setRequests] = useState<RecoveryRequest[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [requestId, setRequestId] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [pin, setPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(0);
  const [stepUpPin, setStepUpPin] = useState("");
  const [pendingApproveId, setPendingApproveId] = useState("");

  useEffect(() => {
    let active = true;
    void fetch("/api/parent/households", { cache: "no-store" })
      .then(async (response) => {
        if (response.status === 401) {
          if (active) setAuthRequired(true);
          return null;
        }
        if (!response.ok) throw new Error("Household access is temporarily unavailable.");
        return response.json();
      })
      .then((data) => {
        if (!active || !data) return;
        const options = Array.isArray(data.households) ? data.households as HouseholdOption[] : [];
        setHouseholds(options);
        if (options.length === 1) setHouseholdId(options[0].householdId);
      })
      .catch((cause) => {
        if (active) setError(cause instanceof Error ? cause.message : "Household access is temporarily unavailable.");
      })
      .finally(() => { if (active) setHouseholdsLoading(false); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const savedId = window.sessionStorage.getItem("jb_parent_pin_recovery_request_id");
      const savedExpiry = window.sessionStorage.getItem("jb_parent_pin_recovery_expires_at");
      if (savedId && savedExpiry) {
        setRequestId(savedId);
        setExpiresAt(savedExpiry);
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const approved = useMemo(
    () => notifications.some((item) => item.requestId === requestId && item.event === "approved"),
    [notifications, requestId],
  );
  const expired = Boolean(expiresAt && Date.parse(expiresAt) <= now);

  const poll = useCallback(async () => {
    if (!householdId) return;
    try {
      const [requestResponse, notificationResponse] = await Promise.all([
        fetch(`/api/parent/pin/recovery/requests?householdId=${encodeURIComponent(householdId)}`, { cache: "no-store" }),
        fetch(`/api/parent/pin/recovery/notifications?householdId=${encodeURIComponent(householdId)}`, { cache: "no-store" }),
      ]);
      if (requestResponse.ok) {
        const data = await requestResponse.json();
        setRequests(Array.isArray(data.requests) ? data.requests : []);
      }
      if (notificationResponse.ok) {
        const data = await notificationResponse.json();
        setNotifications(Array.isArray(data.notifications) ? data.notifications : []);
      }
    } catch {
      // A transient polling failure is not treated as a security decision.
    }
  }, [householdId]);

  useEffect(() => {
    if (!householdId) return;
    const initialTimer = window.setTimeout(() => void poll(), 0);
    const timer = window.setInterval(() => void poll(), 5000);
    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(timer);
    };
  }, [householdId, poll]);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError("");
    setMessage("");
    try { await action(); }
    catch (cause) {
      const code = typeof cause === "object" && cause !== null && "code" in cause
        ? (cause as { code?: string }).code
        : undefined;
      if (code === "step_up_required") setError("Enter the parent PIN to approve recovery.");
      else setError(cause instanceof Error ? cause.message : "Recovery is temporarily unavailable.");
    }
    finally { setBusy(false); }
  }

  function startRequest() {
    void run(async () => {
      const data = await post("/api/parent/pin/recovery/request", { householdId });
      setRequestId(data.requestId);
      setExpiresAt(data.expiresAt);
      // Request identifiers are not recovery secrets; the opaque proof stays in the HttpOnly cookie.
      window.sessionStorage.setItem("jb_parent_pin_recovery_request_id", data.requestId);
      window.sessionStorage.setItem("jb_parent_pin_recovery_expires_at", data.expiresAt);
      setMessage("Request created. Approve it from a different paired parent device signed in to the same adult account.");
      await poll();
    });
  }

  function approve(id: string) {
    void run(async () => {
      try {
        await post("/api/parent/pin/recovery/approve", { householdId, requestId: id });
      } catch (cause) {
        const code = typeof cause === "object" && cause !== null && "code" in cause
          ? (cause as { code?: string }).code
          : undefined;
        if (code === "step_up_required") {
          setPendingApproveId(id);
        }
        throw cause;
      }
      setPendingApproveId("");
      setMessage("Approval recorded. Return to the device that started recovery to choose the replacement PIN.");
      await poll();
    });
  }

  function verifyPinAndApprove() {
    if (!pendingApproveId) return;
    void run(async () => {
      await post("/api/parent/pin/verify", { householdId, pin: stepUpPin });
      setStepUpPin("");
      await post("/api/parent/pin/recovery/approve", { householdId, requestId: pendingApproveId });
      setPendingApproveId("");
      setMessage("Approval recorded. Return to the device that started recovery to choose the replacement PIN.");
      await poll();
    });
  }

  function cancel() {
    void run(async () => {
      await post("/api/parent/pin/recovery/cancel", { householdId });
      setRequestId("");
      setExpiresAt("");
      window.sessionStorage.removeItem("jb_parent_pin_recovery_request_id");
      window.sessionStorage.removeItem("jb_parent_pin_recovery_expires_at");
      setPin("");
      setConfirmPin("");
      setMessage("Recovery request cancelled.");
    });
  }

  function complete() {
    if (!/^\d{6,12}$/.test(pin)) { setError("Choose a PIN containing 6–12 digits."); return; }
    if (pin !== confirmPin) { setError("The PIN entries do not match."); return; }
    void run(async () => {
      await post("/api/parent/pin/recovery/complete", { householdId, pin });
      setRequestId("");
      setExpiresAt("");
      window.sessionStorage.removeItem("jb_parent_pin_recovery_request_id");
      window.sessionStorage.removeItem("jb_parent_pin_recovery_expires_at");
      setPin("");
      setConfirmPin("");
      setMessage("The parent PIN was replaced. Existing step-up authorizations are no longer valid.");
    });
  }

  const signInNext = "/parent/recovery?mode=approve";
  const step = !requestId || expired ? 0 : approved ? 2 : 1;
  const roleClass = (active: boolean) =>
    `min-h-11 flex-1 rounded-xl px-3 py-2 font-semibold focus-visible:outline-3 focus-visible:outline-landing-gold ${active ? "bg-landing-pine text-landing-cream" : "text-landing-pine hover:bg-landing-cream"}`;

  return (
    <ParentShell
      narrow
      title="Recover parent PIN"
      intro="Recovery requires two different paired parent devices signed in to the same adult account. Email-only reset is not available."
      actions={<BackHome />}
    >
      <Notice message={message} error={error} />

      {authRequired ? (
        <section className={card}>
          <Heading>Identify your adult account</Heading>
          <p className="mt-2">Enter the email address associated with your JingleBuddy adult account. We’ll send a sign-in link if the account is eligible. Your email identifies the account; it does not authorize a PIN reset.</p>
          <form action="/api/auth/magic-link" method="post" className="mt-4 space-y-3">
            <input type="hidden" name="next" value="/parent/recovery" />
            <label className="block font-semibold" htmlFor="recovery-email">Adult account email</label>
            <input id="recovery-email" name="email" type="email" autoComplete="email" required maxLength={254} className={field} />
            <button type="submit" className={button}>Email me a sign-in link</button>
          </form>
        </section>
      ) : householdsLoading ? (
        <p role="status" className={card}>Checking your household access…</p>
      ) : households.length === 0 ? (
        <p role="status" className={card}>No active household is associated with this signed-in adult account. If you expected one, contact your household administrator.</p>
      ) : households.length > 1 ? (
        <label className={card + " block font-semibold"} htmlFor="recovery-household">
          Household
          <select id="recovery-household" className={field + " mt-1"} value={householdId} onChange={(event) => setHouseholdId(event.target.value)}>
            <option value="">Choose a household</option>
            {households.map((household) => <option key={household.householdId} value={household.householdId}>{household.label}</option>)}
          </select>
        </label>
      ) : (
        <p className={muted}>Household access was resolved from your authenticated adult account.</p>
      )}

      <div className="flex gap-1 rounded-2xl border border-landing-kraft bg-landing-paper p-1 shadow-md" role="group" aria-label="Recovery device role">
        <button type="button" className={roleClass(mode === "request")} aria-pressed={mode === "request"} onClick={() => setMode("request")}>This device needs a new PIN</button>
        <button type="button" className={roleClass(mode === "approve")} aria-pressed={mode === "approve"} onClick={() => setMode("approve")}>Approve on this device</button>
      </div>

      {mode === "request" && (
        <ol aria-label="Progress" className="grid grid-cols-3 gap-2 text-center text-sm">
          {["Start a request", "Confirm on another device", "Choose a new PIN"].map((label, index) => (
            <li key={label} aria-current={index === step ? "step" : undefined} className={`border-t-4 pt-2 ${index <= step ? "border-landing-gold font-semibold text-landing-pine" : "border-landing-kraft text-landing-hearth"}`}>
              {index + 1}. {label}
            </li>
          ))}
        </ol>
      )}

      {mode === "request" ? (
        <section className={card}>
          <Heading>Request recovery</Heading>
          {!requestId ? (
            <>
              <p className="mt-2">Start a 15-minute request. Then use another paired parent device to approve it.</p>
              <button type="button" className={button + " mt-4"} disabled={busy || !householdId || householdsLoading || authRequired} onClick={startRequest}>Start recovery</button>
            </>
          ) : (
            <>
              {!approved && !expired && <p className="mt-2">Request is waiting for approval on another trusted device.</p>}
              <p className="mt-2 text-sm">Expires: <time dateTime={expiresAt}>{new Date(expiresAt).toLocaleString()}</time></p>
              {expired && <p role="status" className="mt-2 text-landing-cranberry">This request has expired. Start a new request.</p>}
              {approved && !expired ? (
                <div className="mt-4 space-y-3">
                  <p role="status" className="font-semibold text-landing-pine">Approved on your other device. Choose a new PIN.</p>
                  <label className="block font-semibold" htmlFor="new-pin">New PIN (6–12 digits)</label>
                  <input id="new-pin" className={field} type="password" inputMode="numeric" autoComplete="new-password" maxLength={12} value={pin} onChange={(event) => setPin(event.target.value.replace(/\D/g, ""))} />
                  <label className="block font-semibold" htmlFor="confirm-pin">Confirm new PIN</label>
                  <input id="confirm-pin" className={field} type="password" inputMode="numeric" autoComplete="new-password" maxLength={12} value={confirmPin} onChange={(event) => setConfirmPin(event.target.value.replace(/\D/g, ""))} />
                  <button type="button" className={button} disabled={busy} onClick={complete}>Replace parent PIN</button>
                </div>
              ) : expired ? (
                <button type="button" className={button + " mt-4"} disabled={busy} onClick={() => { setRequestId(""); setExpiresAt(""); window.sessionStorage.removeItem("jb_parent_pin_recovery_request_id"); window.sessionStorage.removeItem("jb_parent_pin_recovery_expires_at"); }}>Start a new request</button>
              ) : (
                <button type="button" className={quiet + " mt-4"} disabled={busy} onClick={cancel}>Cancel request</button>
              )}
            </>
          )}
        </section>
      ) : (
        <section className={card}>
          <Heading>Approve a recovery request</Heading>
          <p className="mt-2">First, complete a fresh magic-link sign-in on this different paired parent device using the same adult account.</p>
          <Link className={`${quiet} mt-3 inline-flex items-center`} href={`/sign-in?next=${encodeURIComponent(signInNext)}`}>Sign in again with a magic link</Link>
          <h3 className="mt-5 font-semibold">Pending requests</h3>
          {requests.length === 0 ? <p className={"mt-2 " + muted}>No eligible requests are currently available. This list refreshes every five seconds.</p> : (
            <ul className="mt-2 space-y-3">
              {requests.map((request) => (
                <li key={request.requestId} className={item}>
                  <p>Parent PIN recovery requested{request.requestingDeviceName ? ` from ${request.requestingDeviceName}` : " from another device"}.</p>
                  <p className="mt-1 text-sm">Expires {new Date(request.expiresAt).toLocaleString()}</p>
                  <button type="button" className={button + " mt-3"} disabled={busy || Date.parse(request.expiresAt) <= now} onClick={() => approve(request.requestId)}>Approve this request</button>
                </li>
              ))}
            </ul>
          )}
          {pendingApproveId && (
            <div className="mt-4 space-y-2">
              <label className="block font-semibold" htmlFor="recovery-step-up-pin">Parent PIN</label>
              <input id="recovery-step-up-pin" className={field} type="password" inputMode="numeric" autoComplete="off" maxLength={12} value={stepUpPin} onChange={(event) => setStepUpPin(event.target.value.replace(/\D/g, ""))} />
              <button type="button" className={button} disabled={busy || !/^\d{6,12}$/.test(stepUpPin)} onClick={verifyPinAndApprove}>Verify PIN and approve</button>
            </div>
          )}
        </section>
      )}

      <p className={muted}>This integration preview requires an active adult session, household membership, and paired parent-device credential on each device. Recovery requests expire after 15 minutes and can be used once. Approval never displays or transfers the PIN or any recovery secret. The PIN verifier is updated server-side. Email sign-in and household discovery do not replace the required approval from a different paired device.</p>
    </ParentShell>
  );
}
