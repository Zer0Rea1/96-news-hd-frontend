import { useEffect, useRef, useState } from "react";
import {
  ArrowClockwise,
  CheckCircle,
  ContactlessPayment,
  Key,
  Trash,
  Warning,
  X,
} from "@phosphor-icons/react";
import { request } from "../api";
import {
  createNfcReader,
  nfcError,
  nfcUnavailable,
  writeAdminNfcPayload,
  type NfcReader,
} from "../nfc";
import { ErrorMessage } from "./common";

type NfcCredential = {
  id: string;
  label: string;
  active: boolean;
  tap_count: number;
  created_at: string;
  last_used_at: string | null;
  has_uid: boolean;
};

type NfcEvent = {
  id: string;
  created_at: string;
  event_type: string;
  detail: string | Record<string, unknown> | null;
};

type CredentialsResponse = {
  hasPin: boolean;
  credentials: NfcCredential[];
  events: NfcEvent[];
};

type PendingEnroll = {
  credentialId: string;
  payload: string;
  label: string;
};

type NfcOperation = {
  controller: AbortController;
  reader: NfcReader;
};

function formatTimestamp(value: string | null) {
  if (!value) return "Never";
  return new Date(value).toLocaleString("en-PK", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function formatEventDetail(detail: NfcEvent["detail"]) {
  if (!detail) return "—";
  if (typeof detail === "string") return detail;
  return Object.entries(detail)
    .map(([k, v]) => `${k}: ${String(v)}`)
    .join(" · ");
}

export default function SecurityKeys() {
  const [data, setData] = useState<CredentialsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refresh, setRefresh] = useState(0);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // PIN form state
  const [currentPin, setCurrentPin] = useState("");
  const [newPin, setNewPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [savingPin, setSavingPin] = useState(false);

  // Enrollment state
  const [cardLabel, setCardLabel] = useState("");
  const [enrollPin, setEnrollPin] = useState("");
  const [enrolling, setEnrolling] = useState(false);
  const [pendingEnroll, setPendingEnroll] = useState<PendingEnroll | null>(null);
  const [writingCard, setWritingCard] = useState(false);
  const [nfcMessage, setNfcMessage] = useState("");
  const operationRef = useRef<NfcOperation | null>(null);

  // Revoke confirmation state
  const [revokeTarget, setRevokeTarget] = useState<NfcCredential | null>(null);
  const [revoking, setRevoking] = useState(false);

  const unavailable = nfcUnavailable();

  function abortNfc() {
    const current = operationRef.current;
    operationRef.current = null;
    if (current) {
      current.reader.onreading = null;
      current.reader.onreadingerror = null;
      current.controller.abort();
    }
  }

  useEffect(() => {
    function handleVisibilityChange() {
      if (document.hidden && operationRef.current) {
        abortNfc();
        setWritingCard(false);
        setNfcMessage(
          "NFC write stopped because the page is no longer visible. Try writing again when you return.",
        );
      }
    }
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      abortNfc();
    };
  }, []);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError("");
    void request<CredentialsResponse>("/admin/nfc/credentials")
      .then((res) => {
        if (alive) setData(res);
      })
      .catch((err) => {
        if (alive) setError(err instanceof Error ? err.message : "Could not load NFC security settings.");
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [refresh]);

  async function savePin(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setNotice("");
    if (newPin.length < 6 || newPin.length > 32) {
      setError("Admin NFC PIN must be between 6 and 32 characters.");
      return;
    }
    if (newPin !== confirmPin) {
      setError("New PIN and confirmation PIN do not match.");
      return;
    }
    setSavingPin(true);
    try {
      await request("/admin/nfc/pin", {
        method: "POST",
        body: JSON.stringify({
          pin: newPin,
          ...(data?.hasPin ? { currentPin } : {}),
        }),
      });
      setCurrentPin("");
      setNewPin("");
      setConfirmPin("");
      setNotice("Admin NFC PIN saved.");
      setRefresh((v) => v + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update Admin NFC PIN.");
    } finally {
      setSavingPin(false);
    }
  }

  async function prepareEnrollment(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setNotice("");
    setNfcMessage("");
    const trimmed = cardLabel.trim();
    if (!trimmed) {
      setError("Enter a label for the security card.");
      return;
    }
    if (enrollPin.length < 6 || enrollPin.length > 32) {
      setError("Enter your 6–32 character Step-Up PIN to enroll a card.");
      return;
    }
    setEnrolling(true);
    try {
      const res = await request<{ credentialId: string; payload: string }>(
        "/admin/nfc/enroll",
        {
          method: "POST",
          body: JSON.stringify({ label: trimmed, pin: enrollPin }),
        },
      );
      setPendingEnroll({
        credentialId: res.credentialId,
        payload: res.payload,
        label: trimmed,
      });
      setEnrollPin("");
      setCardLabel("");
      setNfcMessage(
        `Card "${trimmed}" prepared. Tap "Write to NTAG215 Card" and hold your card against your Android phone to activate it.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start card enrollment.");
    } finally {
      setEnrolling(false);
    }
  }

  async function writePendingCard() {
    if (!pendingEnroll) return;
    abortNfc();
    setError("");
    setNotice("");

    let current: NfcOperation | undefined;
    try {
      const controller = new AbortController();
      const reader = createNfcReader();
      current = { controller, reader };
      operationRef.current = current;
      setWritingCard(true);
      setNfcMessage(
        `Hold your NTAG215 card against your unlocked Android phone to write "${pendingEnroll.label}"…`,
      );

      await writeAdminNfcPayload(reader, pendingEnroll.payload, controller.signal);
      if (controller.signal.aborted || operationRef.current !== current) return;

      setNfcMessage("Confirming card activation…");
      await request(
        `/admin/nfc/enroll/${encodeURIComponent(pendingEnroll.credentialId)}/confirm`,
        {
          method: "POST",
          body: JSON.stringify({}),
          signal: controller.signal,
        },
      );
      if (controller.signal.aborted || operationRef.current !== current) return;

      const enrolledLabel = pendingEnroll.label;
      setPendingEnroll(null);
      setNfcMessage("");
      setNotice(`NTAG215 card "${enrolledLabel}" enrolled and activated.`);
      setRefresh((v) => v + 1);
    } catch (err) {
      if (!current || operationRef.current === current) {
        if (!(err instanceof DOMException && err.name === "AbortError")) {
          setError(nfcError(err));
          setNfcMessage("");
        }
      }
    } finally {
      if (current && operationRef.current === current) {
        abortNfc();
        setWritingCard(false);
      }
    }
  }

  function cancelPendingWrite() {
    abortNfc();
    setWritingCard(false);
    setPendingEnroll(null);
    setNfcMessage("Card enrollment cancelled.");
  }

  async function revokeCard() {
    if (!revokeTarget) return;
    setRevoking(true);
    setError("");
    setNotice("");
    try {
      await request(`/admin/nfc/credentials/${encodeURIComponent(revokeTarget.id)}`, {
        method: "DELETE",
      });
      setNotice(`Security card "${revokeTarget.label}" revoked.`);
      setRevokeTarget(null);
      setRefresh((v) => v + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not revoke security card.");
    } finally {
      setRevoking(false);
    }
  }

  return (
    <>
      <div className="page-heading">
        <div>
          <div className="section-label">HARDWARE SIGN-IN</div>
          <h1>Security &amp; NFC Keys</h1>
          <p>
            Manage your Admin NFC PIN, enroll NTAG215 security cards for passwordless sign-in, and review tap audit events.
          </p>
        </div>
        <button
          type="button"
          className="button secondary"
          disabled={loading}
          onClick={() => setRefresh((v) => v + 1)}
        >
          <ArrowClockwise size={17} />
          Refresh
        </button>
      </div>

      <ErrorMessage message={error} />
      {notice && (
        <p className="notice" role="status">
          <CheckCircle size={18} weight="fill" /> {notice}
        </p>
      )}

      {loading && !data ? (
        <div className="loading" role="status">
          Loading security settings…
        </div>
      ) : data ? (
        <div className="security-grid">
          <section className="security-card" aria-labelledby="pin-heading">
            <div className="security-card-head">
              <div>
                <h2 id="pin-heading">
                  <Key size={19} /> Admin NFC PIN
                </h2>
                <p>Required alongside every NTAG215 card tap when signing in or enrolling cards.</p>
              </div>
              <span className={`status ${data.hasPin ? "status-active" : "status-draft"}`}>
                {data.hasPin ? "Configured" : "Not set"}
              </span>
            </div>

            <form className="security-form" onSubmit={(e) => void savePin(e)}>
              {data.hasPin && (
                <label className="field">
                  Current Admin NFC PIN
                  <input
                    type="password"
                    autoComplete="current-password"
                    required
                    value={currentPin}
                    disabled={savingPin}
                    onChange={(e) => setCurrentPin(e.target.value)}
                  />
                </label>
              )}
              <label className="field">
                {data.hasPin ? "New Admin NFC PIN (6–32 chars)" : "Admin NFC PIN (6–32 chars)"}
                <input
                  type="password"
                  autoComplete="new-password"
                  minLength={6}
                  maxLength={32}
                  required
                  value={newPin}
                  disabled={savingPin}
                  onChange={(e) => setNewPin(e.target.value)}
                />
              </label>
              <label className="field">
                Confirm Admin NFC PIN
                <input
                  type="password"
                  autoComplete="new-password"
                  minLength={6}
                  maxLength={32}
                  required
                  value={confirmPin}
                  disabled={savingPin}
                  onChange={(e) => setConfirmPin(e.target.value)}
                />
              </label>
              <button className="button primary" disabled={savingPin}>
                {savingPin ? "Saving PIN…" : data.hasPin ? "Update Admin NFC PIN" : "Set Admin NFC PIN"}
              </button>
            </form>
          </section>

          <section className="security-card" aria-labelledby="enroll-heading">
            <div className="security-card-head">
              <div>
                <h2 id="enroll-heading">
                  <ContactlessPayment size={19} /> Enroll NTAG215 Card
                </h2>
                <p>
                  Provision a rotating secret onto a physical NTAG215 security card using Chrome on Android.
                </p>
              </div>
            </div>

            {unavailable && <p className="nfc-help">{unavailable}</p>}

            {!pendingEnroll ? (
              <form className="security-enroll-form" onSubmit={(e) => void prepareEnrollment(e)}>
                <label className="field">
                  Card label
                  <input
                    type="text"
                    placeholder="e.g. Owner Primary Card"
                    maxLength={80}
                    required
                    value={cardLabel}
                    disabled={enrolling || !data.hasPin}
                    onChange={(e) => setCardLabel(e.target.value)}
                  />
                </label>
                <label className="field">
                  Admin NFC PIN
                  <input
                    type="password"
                    autoComplete="current-password"
                    minLength={6}
                    maxLength={32}
                    required
                    value={enrollPin}
                    disabled={enrolling || !data.hasPin}
                    onChange={(e) => setEnrollPin(e.target.value)}
                  />
                </label>
                <button
                  className="button primary"
                  disabled={enrolling || !data.hasPin || Boolean(unavailable)}
                >
                  <ContactlessPayment size={18} />
                  {enrolling ? "Preparing card…" : "Prepare NTAG215 Card"}
                </button>
              </form>
            ) : (
              <div className="security-pending-enroll">
                <p className="nfc-message" role="status">
                  {nfcMessage}
                </p>
                <div className="nfc-gate-actions">
                  <button
                    type="button"
                    className="button primary"
                    disabled={writingCard || Boolean(unavailable)}
                    onClick={() => void writePendingCard()}
                  >
                    <ContactlessPayment size={18} />
                    {writingCard ? "Writing to card…" : "Write to NTAG215 Card"}
                  </button>
                  <button
                    type="button"
                    className="button secondary"
                    onClick={cancelPendingWrite}
                  >
                    <X size={16} />
                    Cancel
                  </button>
                </div>
              </div>
            )}

            {!pendingEnroll && nfcMessage && (
              <p className="nfc-message" role="status">
                {nfcMessage}
              </p>
            )}
          </section>

          <section className="directory-panel security-card-wide" aria-label="Enrolled NTAG215 cards">
            <div className="panel-heading">
              <div>
                <h2>
                  Registered cards <span>{data.credentials.length}</span>
                </h2>
              </div>
            </div>

            {revokeTarget && (
              <div className="application-inspector">
                <h3>Revoke &ldquo;{revokeTarget.label}&rdquo;?</h3>
                <p>
                  This permanently deactivates the card so it can never be used to unlock Admin again.
                </p>
                <div className="application-review-actions">
                  <button
                    type="button"
                    className="button secondary"
                    disabled={revoking}
                    onClick={() => setRevokeTarget(null)}
                  >
                    Keep card
                  </button>
                  <button
                    type="button"
                    className="button danger"
                    disabled={revoking}
                    onClick={() => void revokeCard()}
                  >
                    {revoking ? "Revoking…" : "Revoke card permanently"}
                  </button>
                </div>
              </div>
            )}

            {!data.credentials.length ? (
              <div className="empty-state">
                <ContactlessPayment size={30} />
                <h3>No NTAG215 cards enrolled</h3>
                <p>Enroll a physical NTAG215 card on Android Chrome to enable hardware 2FA.</p>
              </div>
            ) : (
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>LABEL</th>
                      <th>STATUS</th>
                      <th>UID BOUND</th>
                      <th>TAPS</th>
                      <th>LAST USED</th>
                      <th>CREATED</th>
                      <th>
                        <span className="visually-hidden">Actions</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.credentials.map((cred) => (
                      <tr key={cred.id}>
                        <td>
                          <strong>{cred.label}</strong>
                        </td>
                        <td>
                          <span className={`status ${cred.active ? "status-active" : "status-revoked"}`}>
                            {cred.active ? "Active" : "Revoked"}
                          </span>
                        </td>
                        <td>{cred.has_uid ? "Yes" : "No"}</td>
                        <td>{cred.tap_count}</td>
                        <td>{formatTimestamp(cred.last_used_at)}</td>
                        <td>{formatTimestamp(cred.created_at)}</td>
                        <td className="row-action">
                          {cred.active ? (
                            <button
                              type="button"
                              className="button secondary compact danger-text"
                              onClick={() => setRevokeTarget(cred)}
                            >
                              <Trash size={15} />
                              Revoke
                            </button>
                          ) : (
                            <span className="muted">Revoked</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="directory-panel security-card-wide" aria-label="NFC security audit events">
            <div className="panel-heading">
              <div>
                <h2>
                  Security audit events <span>{data.events.length}</span>
                </h2>
              </div>
            </div>
            {!data.events.length ? (
              <div className="empty-state">
                <h3>No security events recorded yet</h3>
                <p>PIN updates, card enrollments, verifications, and clone alerts will appear here.</p>
              </div>
            ) : (
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>WHEN</th>
                      <th>EVENT</th>
                      <th>DETAILS</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.events.map((ev) => {
                      const isClone = ev.event_type === "clone_alert";
                      return (
                        <tr
                          key={ev.id}
                          className={isClone ? "nfc-clone-alert" : undefined}
                        >
                          <td>
                            <time dateTime={ev.created_at}>{formatTimestamp(ev.created_at)}</time>
                          </td>
                          <td>
                            {isClone ? (
                              <span className="status status-revoked">
                                <Warning size={14} weight="fill" />
                                clone_alert
                              </span>
                            ) : (
                              <span>{ev.event_type}</span>
                            )}
                          </td>
                          <td className="activity-fields">{formatEventDetail(ev.detail)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      ) : null}
    </>
  );
}
