"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

type HouseholdOption = { householdId: string; label: string };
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

type Child = { id: string; nickname: string };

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
    Object.assign(error, { status: response.status });
    throw error;
  }
  return data;
}

function getInstallationId() {
  const key = "jb_parent_installation_id";
  const saved = window.localStorage.getItem(key);
  if (saved && /^[A-Za-z0-9_-]{40,64}$/.test(saved)) return saved;

  const bytes = crypto.getRandomValues(new Uint8Array(32));
  const binary = Array.from(bytes, (value) => String.fromCharCode(value)).join("");
  const generated = btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
  window.localStorage.setItem(key, generated);
  return generated;
}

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
  const [pairing, setPairing] = useState<PairingRequest | null>(null);
  const [requestId, setRequestId] = useState("");
  const [pairingToken, setPairingToken] = useState("");
  const [displayName, setDisplayName] = useState("Parent device");
  const [renameId, setRenameId] = useState("");
  const [renameValue, setRenameValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [missions, setMissions] = useState<Mission[]>([]);
  const [children, setChildren] = useState<Child[]>([]);
  const [newTitle, setNewTitle] = useState("");
  const [newPoints, setNewPoints] = useState("15");
  const [assignMissionId, setAssignMissionId] = useState("");
  const [assignChildId, setAssignChildId] = useState("");
  const [pinConfigured, setPinConfigured] = useState<boolean | null>(null);
  const [newPin, setNewPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [stepUpPin, setStepUpPin] = useState("");
  const [stepUpReady, setStepUpReady] = useState(false);

  const refreshDevices = useCallback(async () => {
    if (!pairedHouseholdId) return;
    const response = await fetch(
      `/api/parent/devices?householdId=${encodeURIComponent(pairedHouseholdId)}`,
      { cache: "no-store" },
    );
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(typeof data.error === "string" ? data.error : "Device inventory is unavailable.");
    setDevices(Array.isArray(data.devices)
      ? data.devices.filter((device: ParentDevice) => device.intendedMode === "parent")
      : []);
  }, [pairedHouseholdId]);

  const refreshMissions = useCallback(async () => {
    if (!pairedHouseholdId) return;
    const response = await fetch(
      `/api/parent/missions?householdId=${encodeURIComponent(pairedHouseholdId)}`,
      { cache: "no-store" },
    );
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(typeof data.error === "string" ? data.error : "Missions unavailable.");
    setMissions(Array.isArray(data.missions) ? data.missions : []);
    setChildren(Array.isArray(data.children) ? data.children : []);
  }, [pairedHouseholdId]);

  const refreshPinStatus = useCallback(async () => {
    if (!pairedHouseholdId) return;
    const response = await fetch(
      `/api/parent/pin/status?householdId=${encodeURIComponent(pairedHouseholdId)}`,
      { cache: "no-store" },
    );
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(typeof data.error === "string" ? data.error : "PIN status is unavailable.");
    setPinConfigured(data.configured === true);
  }, [pairedHouseholdId]);

  useEffect(() => {
    if (!pairedHouseholdId) return;
    let active = true;
    const timer = window.setTimeout(() => {
      void refreshDevices().catch((cause) => {
        if (active) setError(cause instanceof Error ? cause.message : "Device inventory is unavailable.");
      });
      void refreshMissions().catch((cause) => {
        if (active) setError(cause instanceof Error ? cause.message : "Missions unavailable.");
      });
      void refreshPinStatus().catch((cause) => {
        if (active) setError(cause instanceof Error ? cause.message : "PIN status is unavailable.");
      });
    }, 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [pairedHouseholdId, refreshDevices, refreshMissions, refreshPinStatus]);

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
      if (status === 409) setMessage("That request is not ready or is no longer valid. Check its status and try again.");
      else setError(cause instanceof Error ? cause.message : "The operation could not be completed.");
    } finally {
      setBusy(false);
    }
  }

  function startPairing() {
    void perform(async () => {
      const data = await postJson("/api/devices/pairing-request", {
        intendedMode: "parent",
        displayName: displayName.trim() || "Parent device",
        installationId: getInstallationId(),
      });
      setPairing({ requestId: data.requestId, token: data.token, expiresAt: data.expiresAt });
      setMessage("Pairing request created. Share both values with an adult signed in on an already trusted parent device. The token is shown only on this device.");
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

  function revokeDevice(device: ParentDevice) {
    if (!pairedHouseholdId || !window.confirm(`Remove ${device.displayName || "this parent device"}? Its access will end immediately and it will need to be paired again.`)) return;
    void perform(async () => {
      await postJson("/api/parent/devices/revoke", {
        householdId: pairedHouseholdId,
        deviceId: device.deviceId,
      });
      await refreshDevices();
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

  function verifyPin() {
    if (!pairedHouseholdId) return;
    void perform(async () => {
      await postJson("/api/parent/pin/verify", { householdId: pairedHouseholdId, pin: stepUpPin });
      setStepUpPin("");
      setStepUpReady(true);
      setMessage("PIN verified. This creates a short-lived step-up on this device and session. Ordinary parent actions still use adult sign-in, membership, and device trust.");
    });
  }

  async function signOut() {
    await perform(async () => {
      const response = await fetch("/api/auth/sign-out", { method: "POST", cache: "no-store" });
      if (!response.ok) throw new Error("Sign-out could not be completed.");
      window.location.assign("/sign-in");
    });
  }

  async function signOutEverywhere() {
    if (!window.confirm("Sign out everywhere? This ends every adult session for this account and revokes parent devices paired by this account.")) return;
    await perform(async () => {
      const response = await fetch("/api/auth/sign-out-everywhere", { method: "POST", cache: "no-store" });
      if (!response.ok) throw new Error("Sign-out everywhere could not be completed.");
      window.location.assign("/sign-in");
    });
  }

  const unpaired = !pairedDeviceId;

  return (
    <main className="mx-auto min-h-screen max-w-3xl px-5 py-10 text-landing-ink">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-3xl font-semibold text-landing-pine">Parent home</h1>
          <p className="mt-2">Signed in with your adult JingleBuddy account.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={quiet} disabled={busy} onClick={() => void signOut()}>Sign out</button>
          <button type="button" className={quiet} disabled={busy} onClick={() => void signOutEverywhere()}>Sign out everywhere</button>
        </div>
      </header>

      {households.length === 0 ? (
        <section className="mt-8 rounded-xl border border-stone-300 bg-white p-5">
          <h2 className="text-xl font-semibold text-landing-pine">No active household</h2>
          <p className="mt-2">This adult account is not currently associated with an active household. Household membership must be established before a parent device can be paired.</p>
        </section>
      ) : unpaired ? (
        <div className="mt-8 space-y-6">
          <section className="rounded-xl border border-stone-300 bg-white p-5">
            <h2 className="text-xl font-semibold text-landing-pine">Pair this parent device</h2>
            <p className="mt-2">This browser is not paired as a parent device. Create a short-lived pairing request, then approve it from another device signed in to an adult account with access to the household.</p>
            <label className="mt-4 block font-semibold" htmlFor="parent-device-name">Device name</label>
            <input id="parent-device-name" className={field + " mt-1"} maxLength={80} value={displayName} onChange={(event) => setDisplayName(event.target.value)} />
            <button type="button" className={button + " mt-4"} disabled={busy} onClick={startPairing}>Create pairing request</button>
            {pairing && (
              <div className="mt-4 space-y-3 rounded-lg border border-stone-200 p-3">
                <p className="font-semibold">Pairing request · expires {new Date(pairing.expiresAt).toLocaleString()}</p>
                <label className="block text-sm font-semibold" htmlFor="pairing-request-id">Request ID</label>
                <input id="pairing-request-id" readOnly className={field} value={pairing.requestId} />
                <button type="button" className={quiet} onClick={() => void navigator.clipboard.writeText(pairing.requestId)}>Copy request ID</button>
                <label className="block text-sm font-semibold" htmlFor="pairing-token">One-time pairing token</label>
                <input id="pairing-token" readOnly className={field} value={pairing.token} />
                <button type="button" className={quiet} onClick={() => void navigator.clipboard.writeText(pairing.token)}>Copy pairing token</button>
                <p className="text-sm text-stone-600">Keep the token private. It is required to finish pairing and is not saved to browser storage.</p>
                <button type="button" className={button} disabled={busy} onClick={claimPairing}>Check approval and finish pairing</button>
              </div>
            )}
          </section>
          <section className="rounded-xl border border-stone-300 bg-white p-5">
            <h2 className="text-xl font-semibold text-landing-pine">Already have a trusted parent device?</h2>
            <p className="mt-2">A trusted device can approve a pairing request using its authenticated adult session and active household membership.</p>
            <p className="mt-2 text-sm">After approval, return to the new device and choose “Check approval and finish pairing”.</p>
          </section>
        </div>
      ) : (
        <div className="mt-8 space-y-6">
          <section className="rounded-xl border border-stone-300 bg-white p-5">
            <h2 className="text-xl font-semibold text-landing-pine">Trusted parent devices</h2>
            <p className="mt-2">This browser is paired to the active household. You can rename or immediately revoke parent-device access.</p>
            {devices.length === 0 ? <p className="mt-4">No parent devices are currently listed.</p> : (
              <ul className="mt-4 space-y-3">
                {devices.map((device) => (
                  <li key={device.deviceId} className="rounded-lg border border-stone-200 p-3">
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
                        <p className="mt-1 text-sm text-stone-600">{device.revoked ? "Revoked" : "Active"} · Paired {device.createdAt ? new Date(device.createdAt).toLocaleDateString() : "date unavailable"} · Last seen {device.lastSeenAt ? new Date(device.lastSeenAt).toLocaleString() : "not yet recorded"}</p>
                        <div className="mt-3 flex flex-wrap gap-2">
                          {!device.revoked && <>
                            <button type="button" className={quiet} onClick={() => { setRenameId(device.deviceId); setRenameValue(device.displayName || ""); }}>Rename</button>
                            <button type="button" className={quiet} disabled={busy || device.deviceId === pairedDeviceId} onClick={() => revokeDevice(device)}>Revoke access</button>
                          </>}
                        </div>
                        {device.deviceId === pairedDeviceId && <p className="mt-2 text-xs text-stone-500">This device is currently in use and cannot revoke itself from this screen.</p>}
                      </>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section className="rounded-xl border border-stone-300 bg-white p-5">
            <h2 className="text-xl font-semibold text-landing-pine">Approve another parent device</h2>
            <p className="mt-2">Enter the request ID and one-time token shown on the device being paired. Approval is scoped to the household selected below.</p>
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
          <section className="rounded-xl border border-stone-300 bg-white p-5">
            <h2 className="text-xl font-semibold text-landing-pine">Parent PIN</h2>
            <p className="mt-2">The PIN is a step-up check after adult sign-in. It is not required merely to open Parent home, and it never pairs a device. Current Parent home actions use adult sign-in, membership, and device trust. They do not yet require this PIN step-up.</p>
            {pinConfigured === null ? (
              <p role="status" className="mt-3">Checking whether a parent PIN is already set…</p>
            ) : pinConfigured ? (
              <div className="mt-4 space-y-3">
                <p>A parent PIN is configured for this adult account.</p>
                <label className="block font-semibold" htmlFor="parent-step-up-pin">Enter PIN to confirm a step-up</label>
                <input id="parent-step-up-pin" className={field} type="password" inputMode="numeric" autoComplete="off" maxLength={12} value={stepUpPin} onChange={(event) => setStepUpPin(event.target.value.replace(/\D/g, ""))} />
                <button type="button" className={button} disabled={busy || !/^\d{6,12}$/.test(stepUpPin)} onClick={verifyPin}>Verify parent PIN</button>
                {stepUpReady && <p role="status">Step-up is active on this device. Current Parent home actions still use adult sign-in, membership, and device trust.</p>}
                <p className="text-sm"><Link className="underline" href="/parent/recovery">Forgot parent PIN?</Link></p>
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                <p>Set a 6–12 digit parent PIN for this adult account. You will need another trusted parent device to replace it later.</p>
                <label className="block font-semibold" htmlFor="parent-new-pin">New PIN</label>
                <input id="parent-new-pin" className={field} type="password" inputMode="numeric" autoComplete="new-password" maxLength={12} value={newPin} onChange={(event) => setNewPin(event.target.value.replace(/\D/g, ""))} />
                <label className="block font-semibold" htmlFor="parent-confirm-pin">Confirm PIN</label>
                <input id="parent-confirm-pin" className={field} type="password" inputMode="numeric" autoComplete="new-password" maxLength={12} value={confirmPin} onChange={(event) => setConfirmPin(event.target.value.replace(/\D/g, ""))} />
                <button type="button" className={button} disabled={busy} onClick={establishPin}>Save parent PIN</button>
              </div>
            )}
          </section>

          <section className="rounded-xl border border-stone-300 bg-white p-5">
            <h2 className="text-xl font-semibold text-landing-pine">Parent PIN recovery</h2>
            <p className="mt-2">If you need to recover the parent PIN, use the trusted-device approval process.</p>
            <Link className="mt-3 inline-block underline" href="/parent/recovery">Recover parent PIN</Link>
          </section>

          <section className="rounded-xl border border-stone-300 bg-white p-5">
            <h2 className="text-xl font-semibold text-landing-pine">Mission management</h2>
            <p className="mt-2 text-sm text-stone-600">Create and assign real household missions. Submissions and approval are handled through the server endpoints.</p>
            <div className="mt-4 space-y-3">
              <label className="block font-semibold" htmlFor="mission-title">New mission title</label>
              <input id="mission-title" className={field} value={newTitle} onChange={(e) => setNewTitle(e.target.value)} maxLength={120} />
              <label className="block font-semibold" htmlFor="mission-points">Points</label>
              <input id="mission-points" className={field} type="number" min={1} max={100} value={newPoints} onChange={(e) => setNewPoints(e.target.value)} />
              <button type="button" className={button} disabled={busy || !newTitle.trim()} onClick={createMission}>Create mission</button>
            </div>
            {missions.length > 0 && children.length > 0 && (
              <div className="mt-6 space-y-3">
                <h3 className="font-semibold">Assign a mission</h3>
                <select className={field} value={assignMissionId} onChange={(e) => setAssignMissionId(e.target.value)}>
                  <option value="">Select mission</option>
                  {missions.filter((m) => !m.assigned_child_id).map((m) => <option key={m.id} value={m.id}>{m.title} ({m.points} pts)</option>)}
                </select>
                <select className={field} value={assignChildId} onChange={(e) => setAssignChildId(e.target.value)}>
                  <option value="">Select child</option>
                  {children.map((c) => <option key={c.id} value={c.id}>{c.nickname}</option>)}
                </select>
                <button type="button" className={button} disabled={busy || !assignMissionId || !assignChildId} onClick={assignMission}>Assign</button>
              </div>
            )}
            {missions.length > 0 && (
              <ul className="mt-6 space-y-2">
                {missions.map((m) => (
                  <li key={m.id} className="rounded border border-stone-200 p-2 text-sm">
                    <strong>{m.title}</strong> — {m.points} pts
                    {m.assigned_child_id ? ` · assigned` : " · unassigned"}
                    {m.note && <p className="text-stone-600">{m.note}</p>}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}

      {message && <p role="status" className="mt-5 rounded-lg bg-white p-3 text-landing-pine">{message}</p>}
      {error && <p role="alert" className="mt-5 rounded-lg bg-white p-3 text-landing-cranberry">{error}</p>}
      <p className="mt-6 text-sm text-stone-500">Parent access requires a verified adult account, active household membership, and a paired parent-mode device. Email sign-in alone does not pair a device or grant PIN recovery authority.</p>
    </main>
  );
}
