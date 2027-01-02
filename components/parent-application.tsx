"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { PairingQr } from "@/components/pairing-qr";
import { TabPanel, Tabs } from "@/components/parent-tabs";
import { Heading, Notice, ParentShell, button, card, field, item, muted, quiet } from "@/components/parent-ui";
import { getInstallationId } from "@/lib/client/installation-id";
import { postJson } from "@/lib/client/post-json";
import { createRefreshSequence } from "@/lib/client/refresh-sequence";
import type { HouseholdOption } from "@/lib/household-options";
import { STARTER_MISSION_TEMPLATES } from "@/lib/mission-templates";
import { buildPairingApprovalUrl, pairingConfirmationCode, parsePairingApprovalInput } from "@/lib/pairing-link";

type ParentDevice = {
  deviceId: string;
  displayName: string | null;
  intendedMode: "parent" | "kid";
  createdAt: string;
  lastSeenAt: string | null;
  revoked: boolean;
};

type PairingRequest = { requestId: string; token: string; expiresAt: string };

type Mission = {
  id: string;
  title: string;
  note: string | null;
  points: number;
  assigned_child_id: string | null;
  created_at: string;
};

type Submission = {
  id: string;
  mission_id: string;
  child_id: string;
  status: string;
  submitted_at: string;
  cycle_number: number;
};

type Child = { id: string; nickname: string };

type Award = {
  submission_id: string;
  child_id: string;
  points_awarded: number;
};

type KidPairingPreview = {
  requestId: string;
  displayName: string | null;
  intendedMode: "kid";
  expiresAt: string;
  status: string;
  householdId: string;
};

export function ParentApplication({
  households,
  pairedHouseholdId,
  pairedDeviceId,
}: {
  households: HouseholdOption[];
  pairedHouseholdId: string | null;
  pairedDeviceId: string | null;
}) {
  const [selectedHousehold, setSelectedHousehold] = useState(
    pairedHouseholdId ?? households[0]?.householdId ?? "",
  );
  const [devices, setDevices] = useState<ParentDevice[]>([]);
  const [pendingRequests, setPendingRequests] = useState<Array<{
    requestId: string;
    displayName: string | null;
    intendedMode: "parent" | "kid";
    expiresAt: string;
    status: "pending" | "approved";
  }>>([]);
  const [pairing, setPairing] = useState<PairingRequest | null>(null);
  const [requestId, setRequestId] = useState("");
  const [pairingToken, setPairingToken] = useState("");
  const [displayName, setDisplayName] = useState("Parent device");
  const [renameId, setRenameId] = useState("");
  const [renameValue, setRenameValue] = useState("");
  const [tab, setTab] = useState<"missions" | "devices" | "notifications">("missions");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [missions, setMissions] = useState<Mission[]>([]);
  const [children, setChildren] = useState<Child[]>([]);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [awards, setAwards] = useState<Award[]>([]);
  const [householdPoints, setHouseholdPoints] = useState(0);
  const [missionsLoading, setMissionsLoading] = useState(false);
  const [missionsError, setMissionsError] = useState("");
  const [missionsOffline, setMissionsOffline] = useState(false);
  const [editMissionId, setEditMissionId] = useState("");
  const [editTitle, setEditTitle] = useState("");
  const [editPoints, setEditPoints] = useState("15");
  const [kidRequestId, setKidRequestId] = useState("");
  const [kidPairingToken, setKidPairingToken] = useState("");
  const [pairingLinkPaste, setPairingLinkPaste] = useState("");
  const [kidPreview, setKidPreview] = useState<KidPairingPreview | null>(null);
  const [newTitle, setNewTitle] = useState("");
  const [newPoints, setNewPoints] = useState("15");
  const [assignMissionId, setAssignMissionId] = useState("");
  const [assignChildId, setAssignChildId] = useState("");
  const [pinConfigured, setPinConfigured] = useState<boolean | null>(null);
  const [pinStatusError, setPinStatusError] = useState("");
  const [newPin, setNewPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [stepUpPin, setStepUpPin] = useState("");
  const [pendingStepUp, setPendingStepUp] = useState<null | (() => Promise<void>)>(null);
  const [stepUpOpen, setStepUpOpen] = useState(false);
  const [notifications, setNotifications] = useState<Array<{
    notificationId: string;
    eventType: string;
    summary: string;
    occurredAt: string;
    readAt: string | null;
  }>>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const devicesRefresh = useRef(createRefreshSequence());
  const missionsRefresh = useRef(createRefreshSequence());
  const notificationsRefresh = useRef(createRefreshSequence());
  const pinStatusRefresh = useRef(createRefreshSequence());

  const refreshDevices = useCallback(async () => {
    if (!pairedHouseholdId) return;
    const requestId = devicesRefresh.current.next();
    try {
      const response = await fetch(
        `/api/parent/devices?householdId=${encodeURIComponent(pairedHouseholdId)}`,
        { cache: "no-store" },
      );
      const data = await response.json().catch(() => ({}));
      if (!devicesRefresh.current.isCurrent(requestId)) return;
      if (!response.ok) throw new Error(typeof data.error === "string" ? data.error : "Device inventory is unavailable.");
      setDevices(Array.isArray(data.devices) ? data.devices : []);
      setPendingRequests(Array.isArray(data.pendingRequests) ? data.pendingRequests : []);
    } catch (cause) {
      if (!devicesRefresh.current.isCurrent(requestId)) return;
      throw cause;
    }
  }, [pairedHouseholdId]);

  const refreshMissions = useCallback(async () => {
    if (!pairedHouseholdId) return;
    const requestId = missionsRefresh.current.next();
    setMissionsLoading(true);
    setMissionsError("");
    setMissionsOffline(false);
    try {
      if (typeof navigator !== "undefined" && navigator.onLine === false) {
        throw Object.assign(new Error("You appear to be offline. Missions will reload when the connection returns."), { offline: true });
      }
      const response = await fetch(
        `/api/parent/missions?householdId=${encodeURIComponent(pairedHouseholdId)}`,
        { cache: "no-store" },
      );
      const data = await response.json().catch(() => ({}));
      if (!missionsRefresh.current.isCurrent(requestId)) return;
      if (!response.ok) throw new Error(typeof data.error === "string" ? data.error : "Missions unavailable.");
      setMissions(Array.isArray(data.missions) ? data.missions : []);
      setChildren(Array.isArray(data.children) ? data.children : []);
      setSubmissions(Array.isArray(data.submissions) ? data.submissions : []);
      setAwards(Array.isArray(data.awards) ? data.awards : []);
      setHouseholdPoints(typeof data.householdPoints === "number" ? data.householdPoints : 0);
    } catch (cause) {
      if (!missionsRefresh.current.isCurrent(requestId)) return;
      const offline = (typeof navigator !== "undefined" && navigator.onLine === false)
        || (typeof cause === "object" && cause !== null && "offline" in cause)
        || (cause instanceof TypeError);
      setMissionsOffline(offline);
      setMissionsError(offline
        ? "You appear to be offline. Missions will reload when the connection returns."
        : cause instanceof Error ? cause.message : "Missions unavailable.");
      throw cause;
    } finally {
      if (missionsRefresh.current.isCurrent(requestId)) setMissionsLoading(false);
    }
  }, [pairedHouseholdId]);

  const refreshNotifications = useCallback(async () => {
    if (!pairedHouseholdId) return;
    const requestId = notificationsRefresh.current.next();
    try {
      const response = await fetch(
        `/api/parent/notifications?householdId=${encodeURIComponent(pairedHouseholdId)}`,
        { cache: "no-store" },
      );
      const data = await response.json().catch(() => ({}));
      if (!notificationsRefresh.current.isCurrent(requestId)) return;
      if (!response.ok) throw new Error(typeof data.error === "string" ? data.error : "Notifications are unavailable.");
      setNotifications(Array.isArray(data.notifications) ? data.notifications : []);
      setUnreadCount(typeof data.unreadCount === "number" ? data.unreadCount : 0);
    } catch (cause) {
      if (!notificationsRefresh.current.isCurrent(requestId)) return;
      throw cause;
    }
  }, [pairedHouseholdId]);

  const refreshPinStatus = useCallback(async () => {
    if (!pairedHouseholdId) return;
    const requestId = pinStatusRefresh.current.next();
    try {
      const response = await fetch(
        `/api/parent/pin/status?householdId=${encodeURIComponent(pairedHouseholdId)}`,
        { cache: "no-store" },
      );
      const data = await response.json().catch(() => ({}));
      if (!pinStatusRefresh.current.isCurrent(requestId)) return;
      if (!response.ok) throw new Error(typeof data.error === "string" ? data.error : "PIN status is unavailable.");
      setPinConfigured(data.configured === true);
      setPinStatusError("");
    } catch (cause) {
      if (!pinStatusRefresh.current.isCurrent(requestId)) return;
      throw cause;
    }
  }, [pairedHouseholdId]);

  useEffect(() => {
    if (!pairedHouseholdId) return;
    let active = true;
    const timer = window.setTimeout(() => {
      void refreshDevices().catch((cause) => {
        if (active) setError(cause instanceof Error ? cause.message : "Device inventory is unavailable.");
      });
      void refreshMissions().catch(() => {
        // Mission load errors stay in the mission section so the rest of Parent home remains usable.
      });
      void refreshPinStatus().catch((cause) => {
        if (!active) return;
        setPinStatusError(cause instanceof Error ? cause.message : "PIN status is unavailable.");
        setError(cause instanceof Error ? cause.message : "PIN status is unavailable.");
      });
      void refreshNotifications().catch((cause) => {
        if (active) setError(cause instanceof Error ? cause.message : "Notifications are unavailable.");
      });
    }, 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [pairedHouseholdId, refreshDevices, refreshMissions, refreshPinStatus, refreshNotifications]);

  useEffect(() => {
    if (!pairedHouseholdId) return;
    const onOnline = () => {
      void refreshMissions().catch(() => undefined);
    };
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, [pairedHouseholdId, refreshMissions]);

  async function perform(action: () => Promise<void>) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await action();
    } catch (cause) {
      const status = typeof cause === "object" && cause !== null && "status" in cause
        ? (cause as { status?: number }).status
        : undefined;
      const code = typeof cause === "object" && cause !== null && "code" in cause
        ? (cause as { code?: string }).code
        : undefined;
      if (status === 403 && code === "step_up_required") {
        setPendingStepUp(() => action);
        setStepUpOpen(true);
        setError("");
      } else if (status === 409) {
        setMessage("That request is not ready or is no longer valid. The latest household state is shown.");
        void refreshMissions().catch(() => undefined);
      } else if (cause instanceof TypeError || (typeof navigator !== "undefined" && navigator.onLine === false)) {
        setError("You appear to be offline. Check the connection and try again.");
      } else setError(cause instanceof Error ? cause.message : "The operation could not be completed.");
    } finally {
      setBusy(false);
    }
  }

  function verifyPinAndRetry() {
    if (!pairedHouseholdId) return;
    void perform(async () => {
      await postJson("/api/parent/pin/verify", { householdId: pairedHouseholdId, pin: stepUpPin });
      setStepUpPin("");
      const retry = pendingStepUp;
      setPendingStepUp(null);
      setStepUpOpen(false);
      if (retry) await retry();
      else setMessage("PIN verified. Sensitive actions can continue on this device for 5 minutes.");
    });
  }

  function startPairing() {
    void perform(async () => {
      const data = await postJson("/api/devices/pairing-request", {
        intendedMode: "parent",
        displayName: displayName.trim() || "Parent device",
        installationId: getInstallationId("jb_parent_installation_id"),
        householdId: selectedHousehold || households[0]?.householdId,
      });
      setPairing({ requestId: data.requestId, token: data.token, expiresAt: data.expiresAt });
      setMessage("Pairing request created. Show the QR code to an adult on an already trusted parent device, or copy the pairing link.");
    });
  }

  function claimPairing() {
    if (!pairing) return;
    void perform(async () => {
      await postJson("/api/devices/pairing-claim", { token: pairing.token });
      setPairing(null);
      setMessage("This device is paired. Refreshing your parent app…");
      window.location.reload();
    });
  }

  function approvePairing() {
    if (!selectedHousehold || !requestId.trim() || !pairingToken.trim()) {
      setError("Choose a household and enter the request ID and pairing token.");
      return;
    }
    void perform(async () => {
      await postJson("/api/parent/devices/pairing-approve", {
        householdId: selectedHousehold,
        requestId: requestId.trim(),
        token: pairingToken.trim(),
      });
      setRequestId("");
      setPairingToken("");
      await refreshDevices();
      setMessage("Parent device approved. The requesting device can now finish pairing.");
      await refreshDevices();
    });
  }

  function saveRename(deviceId: string) {
    if (!pairedHouseholdId) return;
    void perform(async () => {
      await postJson("/api/parent/devices/rename", {
        householdId: pairedHouseholdId,
        deviceId,
        displayName: renameValue.trim(),
      });
      setRenameId("");
      setRenameValue("");
      await refreshDevices();
      setMessage("Device name updated.");
    });
  }

  function cancelPendingRequest(requestId: string) {
    if (!pairedHouseholdId) return;
    void perform(async () => {
      await postJson("/api/parent/devices/pairing-cancel", {
        householdId: pairedHouseholdId,
        requestId,
      });
      await refreshDevices();
      setMessage("Pairing request cancelled.");
    });
  }

  function revokeDevice(device: ParentDevice) {
    if (!pairedHouseholdId || !window.confirm(`Remove ${device.displayName || (device.intendedMode === "kid" ? "this child device" : "this parent device")}? Its access will end immediately and it will need to be paired again.`)) return;
    void perform(async () => {
      await postJson("/api/parent/devices/revoke", {
        householdId: pairedHouseholdId,
        deviceId: device.deviceId,
      });
      await refreshDevices();
      await refreshNotifications().catch(() => undefined);
      setMessage("Device access revoked.");
    });
  }

  function createMission() {
    if (!pairedHouseholdId || !newTitle.trim()) return;
    void perform(async () => {
      await postJson("/api/parent/missions", {
        householdId: pairedHouseholdId,
        title: newTitle.trim(),
        points: Number(newPoints) || 15,
      });
      setNewTitle("");
      setNewPoints("15");
      await refreshMissions();
      setMessage("Mission created.");
    });
  }

  function saveMissionEdit() {
    if (!pairedHouseholdId || !editMissionId || !editTitle.trim()) return;
    void perform(async () => {
      await postJson("/api/parent/missions/edit", {
        householdId: pairedHouseholdId,
        missionId: editMissionId,
        title: editTitle.trim(),
        points: Number(editPoints) || 15,
      });
      setEditMissionId("");
      await refreshMissions();
      setMessage("Mission updated.");
    });
  }

  function reviewSubmission(submissionId: string, action: "approve" | "redo") {
    if (!pairedHouseholdId) return;
    void perform(async () => {
      const result = await postJson("/api/parent/missions/review", {
        householdId: pairedHouseholdId,
        submissionId,
        action,
      }) as { result?: string };
      await refreshMissions();
      if (result.result === "already_approved") {
        setMessage("This submission was already reviewed. The latest household state is shown. Points were not awarded again.");
        return;
      }
      setMessage(action === "approve"
        ? "Submission approved. Points were awarded once and cannot be edited or reset."
        : "Redo requested. No points were awarded.");
    });
  }

  function previewKidPairing() {
    if (!pairedHouseholdId || !kidRequestId.trim() || !kidPairingToken.trim()) return;
    void perform(async () => {
      const preview = await postJson("/api/parent/devices/kid-pairing-preview", {
        householdId: pairedHouseholdId,
        requestId: kidRequestId.trim(),
        token: kidPairingToken.trim(),
      }) as KidPairingPreview;
      setKidPreview(preview);
      await refreshDevices();
      setMessage("Review the child device details before approving.");
    });
  }

  function approveKidPairing() {
    if (!pairedHouseholdId || !kidPreview) return;
    void perform(async () => {
      await postJson("/api/parent/devices/kid-pairing-approve", {
        householdId: pairedHouseholdId,
        requestId: kidPreview.requestId,
        token: kidPairingToken.trim(),
      });
      setKidPreview(null);
      setKidRequestId("");
      setKidPairingToken("");
      await refreshDevices();
      await refreshNotifications().catch(() => undefined);
      setMessage("Child device approved. The child device can now finish pairing.");
    });
  }

  function assignMission() {
    if (!pairedHouseholdId || !assignMissionId || !assignChildId) return;
    void perform(async () => {
      await postJson("/api/parent/missions/assign", {
        householdId: pairedHouseholdId,
        missionId: assignMissionId,
        childId: assignChildId,
      });
      setAssignMissionId("");
      setAssignChildId("");
      await refreshMissions();
      setMessage("Mission assigned.");
    });
  }

  function establishPin() {
    if (!pairedHouseholdId) return;
    if (!/^\d{6,12}$/.test(newPin)) {
      setError("Choose a PIN containing 6–12 digits.");
      return;
    }
    if (newPin !== confirmPin) {
      setError("The PIN entries do not match.");
      return;
    }
    void perform(async () => {
      await postJson("/api/parent/pin/establish", { householdId: pairedHouseholdId, pin: newPin });
      setNewPin("");
      setConfirmPin("");
      setPinConfigured(true);
      setMessage("Parent PIN saved. It is a step-up check, not a sign-in password.");
    });
  }

  function markNotificationRead(notificationId: string) {
    if (!pairedHouseholdId) return;
    void perform(async () => {
      await postJson("/api/parent/notifications/read", {
        householdId: pairedHouseholdId,
        notificationId,
      });
      await refreshNotifications();
    });
  }

  function applyPastedPairingLink() {
    const parsed = parsePairingApprovalInput(pairingLinkPaste);
    if (!parsed) {
      setError("Paste the full pairing link from the other device.");
      return;
    }
    if (parsed.mode === "kid") {
      setKidRequestId(parsed.requestId);
      setKidPairingToken(parsed.token);
    } else {
      setRequestId(parsed.requestId);
      setPairingToken(parsed.token);
    }
    setPairingLinkPaste("");
    setMessage("Pairing link loaded. Review the request before approving.");
  }

  async function signOut() {
    await perform(async () => {
      const response = await fetch("/api/auth/sign-out", { method: "POST", cache: "no-store" });
      if (!response.ok) throw new Error("Sign-out could not be completed.");
      window.location.assign("/sign-in");
    });
  }

  async function signOutEverywhere() {
    if (!window.confirm("Sign out everywhere? This ends every adult session for this account. Trusted devices stay trusted until a parent revokes them.")) return;
    await perform(async () => {
      const response = await fetch("/api/auth/sign-out-everywhere", { method: "POST", cache: "no-store" });
      if (!response.ok) throw new Error("Sign-out everywhere could not be completed.");
      window.location.assign("/sign-in");
    });
  }

  const unpaired = !pairedDeviceId;
  const pendingReviews = submissions.filter((submission) => submission.status === "pending_approval").length;
  const waitingDevices = pendingRequests.filter((request) => request.status === "pending").length;

  return (
    <ParentShell
      actions={
        <>
          <button type="button" className={quiet} disabled={busy} onClick={() => void signOut()}>Sign out</button>
          <button type="button" className={quiet} disabled={busy} onClick={() => void signOutEverywhere()}>Sign out everywhere</button>
        </>
      }
    >
      {/* Stays in view so feedback is visible wherever the grown-up has scrolled. */}
      {(message || error) && (
        <div className="sticky top-2 z-40 space-y-2">
          <Notice message={message} error={error} />
        </div>
      )}

      {households.length === 0 ? (
        <section className={card}>
          <Heading>No active household</Heading>
          <p className="mt-2">This adult account is not currently associated with an active household. Household membership must be established before a parent device can be paired.</p>
        </section>
      ) : unpaired ? (
        <div className="space-y-5">
          <section className={card}>
            <Heading>Pair this parent device</Heading>
            <p className="mt-2">This browser is not paired as a parent device. Create a short-lived pairing request, then approve it from another device signed in to an adult account with access to the household.</p>
            <label className="mt-4 block font-semibold" htmlFor="parent-device-name">Device name</label>
            <input id="parent-device-name" className={field + " mt-1"} maxLength={80} value={displayName} onChange={(event) => setDisplayName(event.target.value)} />
            <button type="button" className={button + " mt-4"} disabled={busy} onClick={startPairing}>Create pairing request</button>
            {pairing && (
              <div className={item + " mt-4 space-y-3"}>
                <p className="font-semibold">Pairing request · expires {new Date(pairing.expiresAt).toLocaleString()}</p>
                <PairingQr value={buildPairingApprovalUrl(window.location.origin, { mode: "parent", requestId: pairing.requestId, token: pairing.token })} />
                <p className="font-semibold">Confirmation code</p>
                <p className="text-2xl tracking-widest">{pairingConfirmationCode(pairing.requestId)}</p>
                <p className={muted}>Scan this code with the camera on a trusted parent device, or copy the pairing link. This screen does not use the camera.</p>
                <button type="button" className={quiet} onClick={() => void navigator.clipboard.writeText(buildPairingApprovalUrl(window.location.origin, { mode: "parent", requestId: pairing.requestId, token: pairing.token }))}>Copy pairing link</button>
                <label className="block text-sm font-semibold" htmlFor="pairing-request-id">Request ID</label>
                <input id="pairing-request-id" readOnly className={field} value={pairing.requestId} />
                <button type="button" className={quiet} onClick={() => void navigator.clipboard.writeText(pairing.requestId)}>Copy request ID</button>
                <label className="block text-sm font-semibold" htmlFor="pairing-token">One-time pairing token</label>
                <input id="pairing-token" readOnly className={field} value={pairing.token} />
                <button type="button" className={quiet} onClick={() => void navigator.clipboard.writeText(pairing.token)}>Copy pairing token</button>
                <p className={muted}>Keep the token private. It is required to finish pairing and is not saved to browser storage.</p>
                <button type="button" className={button} disabled={busy} onClick={claimPairing}>Check approval and finish pairing</button>
              </div>
            )}
          </section>
          <section className={card}>
            <Heading>Already have a trusted parent device?</Heading>
            <p className="mt-2">A trusted device can approve a pairing request using its authenticated adult session and active household membership.</p>
            <p className="mt-2 text-sm">After approval, return to the new device and choose “Check approval and finish pairing”.</p>
          </section>
        </div>
      ) : (
        <>
          {pinConfigured === false && (
            <section className={card + " border-2 border-landing-gold"}>
              <Heading>Set a parent PIN</Heading>
              <p className="mt-2">A parent PIN is a step-up check for sensitive actions. It is not a sign-in password. You will need another trusted parent device to replace it later.</p>
              {pinStatusError && (
                <p role="alert" className="mt-3 text-landing-cranberry">{pinStatusError}</p>
              )}
              <div className="mt-4 max-w-sm space-y-3">
                <label className="block font-semibold" htmlFor="parent-new-pin">New PIN</label>
                <input id="parent-new-pin" className={field} type="password" inputMode="numeric" autoComplete="new-password" maxLength={12} value={newPin} onChange={(event) => setNewPin(event.target.value.replace(/\D/g, ""))} />
                <label className="block font-semibold" htmlFor="parent-confirm-pin">Confirm PIN</label>
                <input id="parent-confirm-pin" className={field} type="password" inputMode="numeric" autoComplete="new-password" maxLength={12} value={confirmPin} onChange={(event) => setConfirmPin(event.target.value.replace(/\D/g, ""))} />
                <button type="button" className={button} disabled={busy} onClick={establishPin}>Save parent PIN</button>
              </div>
            </section>
          )}
          {pinConfigured && (
            <p className="rounded-xl border border-landing-kraft bg-landing-paper px-4 py-3 text-sm shadow-sm">
              Parent PIN is set for this adult account. Sensitive actions ask for it only when needed.
              {" "}
              <Link className="underline" href="/parent/recovery">Forgot parent PIN?</Link>
            </p>
          )}
          {pinStatusError && pinConfigured !== false && (
            <p role="alert" className="text-landing-cranberry">
              {pinStatusError}
              {" "}
              <button type="button" className="underline" disabled={busy} onClick={() => void refreshPinStatus().catch((cause) => setPinStatusError(cause instanceof Error ? cause.message : "PIN status is unavailable."))}>Retry PIN status</button>
            </p>
          )}
          {stepUpOpen && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-landing-ink/60 p-4" role="presentation">
              <section
                role="dialog"
                aria-modal="true"
                aria-labelledby="pin-step-up-title"
                className="max-h-full w-full max-w-md overflow-y-auto rounded-2xl border-2 border-landing-gold bg-landing-paper p-6 shadow-xl"
              >
                <Heading id="pin-step-up-title">Confirm parent PIN</Heading>
                {pinConfigured === false ? (
                  <>
                    <p className="mt-2">This action needs a parent PIN. Set one first, then continue.</p>
                    <button type="button" className={button + " mt-3"} disabled={busy} onClick={() => { setStepUpOpen(false); document.getElementById("parent-new-pin")?.focus(); }}>Set a parent PIN</button>
                  </>
                ) : (
                  <>
                    <p className="mt-2">This action needs a fresh PIN check on this trusted device. After verification, the original action continues. The check lasts 5 minutes.</p>
                    <label className="mt-3 block font-semibold" htmlFor="inline-step-up-pin">Parent PIN</label>
                    <input id="inline-step-up-pin" autoFocus className={field + " mt-1"} type="password" inputMode="numeric" autoComplete="off" maxLength={12} value={stepUpPin} onChange={(event) => setStepUpPin(event.target.value.replace(/\D/g, ""))} />
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button type="button" className={button} disabled={busy || !/^\d{6,12}$/.test(stepUpPin)} onClick={verifyPinAndRetry}>Verify PIN and continue</button>
                      <button type="button" className={quiet} disabled={busy} onClick={() => { setStepUpOpen(false); setPendingStepUp(null); setStepUpPin(""); }}>Cancel</button>
                    </div>
                    <p className="mt-3 text-sm"><Link className="underline" href="/parent/recovery">Forgot parent PIN?</Link></p>
                  </>
                )}
              </section>
            </div>
          )}
          <Tabs
            selected={tab}
            onSelect={setTab}
            options={[
              { id: "missions", label: "Missions", count: pendingReviews, countLabel: "waiting for review" },
              { id: "devices", label: "Devices", count: waitingDevices, countLabel: "waiting for approval" },
              { id: "notifications", label: "Notifications", count: unreadCount, countLabel: "unread" },
            ]}
          />

          <TabPanel id="missions" selected={tab}>
          <section className={card}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <Heading>Waiting for your review</Heading>
              {!missionsError && (
                <p className="rounded-full bg-landing-gold px-4 py-1 font-semibold text-landing-ink" aria-live="polite">Household points earned: {householdPoints}</p>
              )}
            </div>
            {missionsLoading && <p role="status" className="mt-3">Loading missions…</p>}
            {missionsError && (
              <div className="mt-3">
                <p role="alert" className="text-landing-cranberry">{missionsError}</p>
                <button type="button" className={quiet + " mt-2"} disabled={busy || missionsLoading} onClick={() => void refreshMissions().catch(() => undefined)}>
                  {missionsOffline ? "Retry when online" : "Retry loading missions"}
                </button>
              </div>
            )}
            {submissions.filter((submission) => submission.status === "pending_approval").length === 0 ? (
              <p className="mt-3">No submissions are waiting for review.</p>
            ) : (
              <ul className="mt-3 space-y-3">
                {submissions.filter((submission) => submission.status === "pending_approval").map((submission) => {
                  const mission = missions.find((entry) => entry.id === submission.mission_id);
                  const child = children.find((entry) => entry.id === submission.child_id);
                  return (
                    <li key={submission.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-landing-gold bg-landing-cream/60 p-4">
                      <p className="font-semibold">{mission?.title || "Mission"} · {child?.nickname || "Child"} · {mission?.points ?? "?"} points if approved</p>
                      <div className="flex flex-wrap gap-2">
                        <button type="button" className={button} disabled={busy} onClick={() => reviewSubmission(submission.id, "approve")}>Approve</button>
                        <button type="button" className={quiet} disabled={busy} onClick={() => reviewSubmission(submission.id, "redo")}>Request redo</button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
            <p className={"mt-3 " + muted}>Points are earned only when you approve a completed mission. Submitting, assigning, or requesting a redo awards nothing. Points are not spendable, and awarded balances cannot be edited or reset.</p>
          </section>

          <section className={card}>
            <Heading>Household missions</Heading>
            <p className={"mt-1 " + muted}>Create, edit, assign, and review real household missions from server-backed data.</p>
            {!missionsLoading && !missionsError && missions.length === 0 && (
              <p className="mt-4">No household missions yet. Create the first mission for this household.</p>
            )}
            {missions.length > 0 && (
              <ul className="mt-4 space-y-3">
                {missions.map((m) => {
                  const child = children.find((entry) => entry.id === m.assigned_child_id);
                  const latest = submissions.find((entry) => entry.mission_id === m.id);
                  const award = latest ? awards.find((entry) => entry.submission_id === latest.id) : undefined;
                  const statusLabel = !m.assigned_child_id
                    ? "unassigned"
                    : latest?.status === "pending_approval"
                      ? "pending approval"
                      : latest?.status === "redo_requested"
                        ? "redo requested"
                        : latest?.status === "approved"
                          ? "approved"
                          : "assigned";
                  return (
                    <li key={m.id} className={item}>
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <strong>{m.title}</strong>
                          <p className={muted}>
                            {m.points} pts{child ? ` · ${child.nickname}` : ""} · {statusLabel}
                            {award ? ` · ${award.points_awarded} points awarded` : ""}
                          </p>
                          {m.note && <p className={muted}>{m.note}</p>}
                        </div>
                        <button type="button" className={quiet} onClick={() => { setEditMissionId(m.id); setEditTitle(m.title); setEditPoints(String(m.points)); }}>Edit</button>
                      </div>
                      {editMissionId === m.id && (
                        <div className="mt-3 space-y-3 border-t border-landing-kraft pt-3">
                          <h3 className="font-semibold">Edit mission</h3>
                          <p className={muted}>A new point value applies to future completions only. Already approved awards stay the same.</p>
                          <label className="block font-semibold" htmlFor="edit-mission-title">Mission title</label>
                          <input id="edit-mission-title" className={field} value={editTitle} onChange={(e) => setEditTitle(e.target.value)} maxLength={120} />
                          <label className="block font-semibold" htmlFor="edit-mission-points">Points</label>
                          <input id="edit-mission-points" className={field} type="number" min={1} max={100} value={editPoints} onChange={(e) => setEditPoints(e.target.value)} />
                          <div className="flex flex-wrap gap-2">
                            <button type="button" className={button} disabled={busy || !editTitle.trim()} onClick={saveMissionEdit}>Save mission</button>
                            <button type="button" className={quiet} onClick={() => setEditMissionId("")}>Cancel</button>
                          </div>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
            {missions.length > 0 && children.length > 0 && (
              <div className="mt-6 border-t border-landing-kraft pt-4">
                <h3 className="font-semibold">Assign a mission</h3>
                <div className="mt-3 grid items-end gap-3 sm:grid-cols-[2fr_1fr_auto]">
                  <div>
                    <label className="block font-semibold" htmlFor="assign-mission">Mission to assign</label>
                    <select id="assign-mission" className={field + " mt-1"} value={assignMissionId} onChange={(e) => setAssignMissionId(e.target.value)}>
                      <option value="">Select mission</option>
                      {missions.filter((m) => !m.assigned_child_id).map((m) => <option key={m.id} value={m.id}>{m.title} ({m.points} pts)</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold" htmlFor="assign-child">Child</label>
                    <select id="assign-child" className={field + " mt-1"} value={assignChildId} onChange={(e) => setAssignChildId(e.target.value)}>
                      <option value="">Select child</option>
                      {children.map((c) => <option key={c.id} value={c.id}>{c.nickname}</option>)}
                    </select>
                  </div>
                  <button type="button" className={button} disabled={busy || !assignMissionId || !assignChildId} onClick={assignMission}>Assign</button>
                </div>
              </div>
            )}
          </section>

          <section className={card}>
            <Heading>Add a mission</Heading>
            <div className="mt-4 grid items-end gap-3 sm:grid-cols-[1fr_6rem_auto]">
              <div>
                <label className="block font-semibold" htmlFor="mission-title">New mission title</label>
                <input id="mission-title" className={field + " mt-1"} value={newTitle} onChange={(e) => setNewTitle(e.target.value)} maxLength={120} />
              </div>
              <div>
                <label className="block font-semibold" htmlFor="mission-points">Points</label>
                <input id="mission-points" className={field + " mt-1"} type="number" min={1} max={100} value={newPoints} onChange={(e) => setNewPoints(e.target.value)} />
              </div>
              <button type="button" className={button} disabled={busy || !newTitle.trim()} onClick={createMission}>Create mission</button>
            </div>
            <h3 className="mt-6 font-semibold">Starter mission templates</h3>
            <p className={muted}>These are suggestions. Choose one to fill the form, then edit the title or points if you want. You can also ignore the list and create a custom mission.</p>
            <ul className="mt-3 grid gap-2 sm:grid-cols-2">
              {STARTER_MISSION_TEMPLATES.map((template) => (
                <li key={template.id} className="flex items-center justify-between gap-2 rounded-xl border border-dashed border-landing-hearth/50 p-3 text-sm">
                  <span>{template.title} · {template.points} suggested points</span>
                  <button
                    type="button"
                    className={quiet + " shrink-0"}
                    onClick={() => {
                      setNewTitle(template.title);
                      setNewPoints(String(template.points));
                      setMessage(`Template loaded: ${template.title}. Edit the title or points if needed, then create the mission.`);
                      document.getElementById("mission-title")?.focus();
                    }}
                  >
                    Use template
                  </button>
                </li>
              ))}
            </ul>
          </section>
          </TabPanel>

          <TabPanel id="devices" selected={tab}>
          <section className={card}>
            <Heading>Pending device registrations</Heading>
            <p className={"mt-2 " + muted}>New parent and child devices appear here after the household can see the request. Approval still needs the one-time token from the requesting device and, for approval, a fresh parent PIN.</p>
            {pendingRequests.length === 0 ? (
              <p className="mt-3">No pending registrations.</p>
            ) : (
              <ul className="mt-3 space-y-3">
                {pendingRequests.map((request) => (
                  <li key={request.requestId} className={item + " text-sm"}>
                    <p className="font-semibold">{request.displayName || (request.intendedMode === "kid" ? "Child device" : "Parent device")}</p>
                    <p className={"mt-1 " + muted}>{request.intendedMode === "kid" ? "Child" : "Parent"} · {request.status === "approved" ? "Approved, waiting for the device to finish pairing" : "Waiting for approval"} · Expires {new Date(request.expiresAt).toLocaleTimeString()}</p>
                    <p className="mt-1">Confirmation code: {pairingConfirmationCode(request.requestId)}</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {request.status === "pending" && (
                        <button
                          type="button"
                          className={quiet}
                          onClick={() => {
                            if (request.intendedMode === "kid") setKidRequestId(request.requestId);
                            else setRequestId(request.requestId);
                            document.getElementById(request.intendedMode === "kid" ? "kid-pairing-token" : "approval-token")?.focus();
                            setMessage("Enter the one-time token from the requesting device, then review or approve.");
                          }}
                        >
                          Approve
                        </button>
                      )}
                      <button type="button" className={quiet} disabled={busy} onClick={() => cancelPendingRequest(request.requestId)}>Cancel</button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section className={card}>
            <Heading>Trusted parent devices</Heading>
            <p className="mt-2">This browser is paired to the active household. You can rename or immediately revoke parent-device access.</p>
            {devices.filter((device) => device.intendedMode === "parent").length === 0 ? <p className="mt-4">No parent devices are currently listed.</p> : (
              <ul className="mt-4 space-y-3">
                {devices.filter((device) => device.intendedMode === "parent").map((device) => (
                  <li key={device.deviceId} className={item}>
                    {renameId === device.deviceId ? (
                      <div className="space-y-2">
                        <label className="block font-semibold" htmlFor={`rename-${device.deviceId}`}>New device name</label>
                        <input id={`rename-${device.deviceId}`} className={field} maxLength={80} value={renameValue} onChange={(event) => setRenameValue(event.target.value)} />
                        <div className="flex flex-wrap gap-2">
                          <button type="button" className={button} disabled={busy || !renameValue.trim()} onClick={() => saveRename(device.deviceId)}>Save name</button>
                          <button type="button" className={quiet} onClick={() => setRenameId("")}>Cancel</button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <p className="font-semibold">{device.displayName || "Unnamed parent device"}</p>
                        <p className={"mt-1 " + muted}>{device.revoked ? "Revoked" : "Active"} · Paired {device.createdAt ? new Date(device.createdAt).toLocaleDateString() : "date unavailable"} · Last seen {device.lastSeenAt ? new Date(device.lastSeenAt).toLocaleString() : "not yet recorded"}</p>
                        <div className="mt-3 flex flex-wrap gap-2">
                          {!device.revoked && <>
                            <button type="button" className={quiet} onClick={() => { setRenameId(device.deviceId); setRenameValue(device.displayName || ""); }}>Rename</button>
                            <button type="button" className={quiet} disabled={busy || device.deviceId === pairedDeviceId} onClick={() => revokeDevice(device)}>Revoke access</button>
                          </>}
                        </div>
                        {device.deviceId === pairedDeviceId && <p className="mt-2 text-xs text-landing-hearth">This device is currently in use and cannot revoke itself from this screen.</p>}
                      </>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section className={card}>
            <Heading>Child devices</Heading>
            <p className={"mt-2 " + muted}>Kid Mode devices are household resources. They are separate from parent-device enrollment and never receive adult privileges.</p>
            {devices.filter((device) => device.intendedMode === "kid").length === 0 ? (
              <p className="mt-3">No child devices are paired yet.</p>
            ) : (
              <ul className="mt-3 space-y-3">
                {devices.filter((device) => device.intendedMode === "kid").map((device) => (
                  <li key={device.deviceId} className={item + " text-sm"}>
                    <p><strong>{device.displayName || "Child device"}</strong> · {device.revoked ? "revoked" : "active"}</p>
                    <p>Paired {new Date(device.createdAt).toLocaleString()}{device.lastSeenAt ? ` · last seen ${new Date(device.lastSeenAt).toLocaleString()}` : ""}</p>
                    {renameId === device.deviceId ? (
                      <div className="mt-2 space-y-2">
                        <label className="block font-semibold" htmlFor={`rename-kid-${device.deviceId}`}>New child device name</label>
                        <input id={`rename-kid-${device.deviceId}`} className={field} maxLength={80} value={renameValue} onChange={(event) => setRenameValue(event.target.value)} />
                        <div className="flex flex-wrap gap-2">
                          <button type="button" className={button} disabled={busy || !renameValue.trim()} onClick={() => saveRename(device.deviceId)}>Save name</button>
                          <button type="button" className={quiet} onClick={() => setRenameId("")}>Cancel</button>
                        </div>
                      </div>
                    ) : !device.revoked && (
                      <div className="mt-2 flex flex-wrap gap-2">
                        <button type="button" className={quiet} onClick={() => { setRenameId(device.deviceId); setRenameValue(device.displayName || ""); }}>Rename</button>
                        <button type="button" className={quiet} onClick={() => revokeDevice(device)}>Revoke access</button>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section className={card}>
            <Heading>Approve a child device</Heading>
            <p className={"mt-2 " + muted}>Scan the child device QR code with this device&apos;s camera, paste the pairing link, or enter the request ID and one-time token. Approving a child device needs a fresh parent PIN.</p>
            <label className="mt-3 block font-semibold" htmlFor="kid-request-id">Child request ID</label>
            <input id="kid-request-id" className={field + " mt-1"} value={kidRequestId} onChange={(event) => setKidRequestId(event.target.value)} autoComplete="off" />
            <label className="mt-3 block font-semibold" htmlFor="kid-pairing-token">Child pairing token</label>
            <input id="kid-pairing-token" className={field + " mt-1"} value={kidPairingToken} onChange={(event) => setKidPairingToken(event.target.value)} autoComplete="off" />
            <button type="button" className={quiet + " mt-4"} disabled={busy || !kidRequestId.trim() || !kidPairingToken.trim()} onClick={previewKidPairing}>Review child device</button>
            {kidPreview && (
              <div className={item + " mt-4"}>
                <p><strong>{kidPreview.displayName || "Child device"}</strong> · {kidPreview.intendedMode} mode</p>
                <p>Confirmation code: {pairingConfirmationCode(kidPreview.requestId)}</p>
                <p className="text-sm">Household confirmed by the server. Status: {kidPreview.status}. Expires {new Date(kidPreview.expiresAt).toLocaleTimeString()}.</p>
                <button type="button" className={button + " mt-3"} disabled={busy || kidPreview.status !== "pending"} onClick={approveKidPairing}>Approve child device</button>
              </div>
            )}
          </section>
          <section className={card}>
            <Heading>Approve another parent device</Heading>
            <p className="mt-2">Scan the QR code with this device&apos;s camera, paste the pairing link, or enter the request ID and one-time token. Approval is scoped to the household selected below and needs a fresh parent PIN.</p>
            <p className="mt-2 text-sm"><Link className="underline" href="/parent/pair">Open the pairing approval page</Link></p>
            <label className="mt-3 block font-semibold" htmlFor="pairing-link-paste">Pairing link</label>
            <textarea id="pairing-link-paste" className={field + " mt-1"} rows={2} value={pairingLinkPaste} onChange={(event) => setPairingLinkPaste(event.target.value)} />
            <button type="button" className={quiet + " mt-2"} disabled={!pairingLinkPaste.trim()} onClick={applyPastedPairingLink}>Use pasted pairing link</button>
            {households.length > 1 && (
              <label className="mt-3 block font-semibold" htmlFor="approval-household">
                Household
                <select id="approval-household" className={field + " mt-1"} value={selectedHousehold} onChange={(event) => setSelectedHousehold(event.target.value)}>
                  {households.map((household) => <option key={household.householdId} value={household.householdId}>{household.label}</option>)}
                </select>
              </label>
            )}
            <label className="mt-3 block font-semibold" htmlFor="approval-request-id">Request ID</label>
            <input id="approval-request-id" className={field + " mt-1"} value={requestId} onChange={(event) => setRequestId(event.target.value)} autoComplete="off" />
            <label className="mt-3 block font-semibold" htmlFor="approval-token">One-time pairing token</label>
            <input id="approval-token" className={field + " mt-1"} value={pairingToken} onChange={(event) => setPairingToken(event.target.value)} autoComplete="off" />
            <button type="button" className={button + " mt-4"} disabled={busy || !requestId.trim() || !pairingToken.trim()} onClick={approvePairing}>Approve parent device</button>
          </section>
          </TabPanel>

          <TabPanel id="notifications" selected={tab}>
          <section className={card}>
            <Heading>Notifications</Heading>
            <p className={"mt-2 " + muted}>Household pairing, revocation, and PIN recovery events appear here on trusted parent devices.</p>
            {notifications.length === 0 ? <p className="mt-3">No notifications yet.</p> : (
              <ul className="mt-3 space-y-2">
                {notifications.map((item) => (
                  <li key={item.notificationId} className={item + " text-sm"}>
                    <p>{item.summary}</p>
                    <p className="text-landing-hearth">{new Date(item.occurredAt).toLocaleString()}{item.readAt ? " · Read" : " · Unread"}</p>
                    {!item.readAt && (
                      <button type="button" className={quiet + " mt-2"} disabled={busy} onClick={() => markNotificationRead(item.notificationId)}>Mark as read</button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
          </TabPanel>
        </>
      )}

      <p className={muted}>
        Parent access requires a verified adult account, active household membership, and a paired parent-mode device. Email sign-in alone does not pair a device or grant PIN recovery authority.
        {!unpaired && !pinConfigured && <>{" "}<Link className="underline" href="/parent/recovery">Recover parent PIN</Link></>}
      </p>
    </ParentShell>
  );
}
