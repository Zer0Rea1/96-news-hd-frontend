import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import {
  CheckCircle,
  ContactlessPayment,
  QrCode,
  ShieldCheck,
  Warning,
  X,
} from "@phosphor-icons/react";
import { request } from "../api";
import * as api from "../api";
import {
  createNfcReader,
  nfcError,
  nfcUnavailable,
  parseAdminNfcPayload,
  writeAdminNfcPayload,
  type NfcReader,
} from "../nfc";
import { Brand, ErrorMessage } from "./common";

type NfcOperation = {
  controller: AbortController;
  reader: NfcReader;
};

type LoginResponse = {
  token: string;
  expiresAt: string;
  credentialId: string;
  label?: string;
  nextPayload: string;
};

type ApproveResponse = {
  ok: boolean;
  credentialId: string;
  nextPayload: string;
};

type ChallengeResponse = {
  challengeId: string;
  expiresAt: string;
};

type ClaimResponse = {
  token?: string;
  expiresAt?: string;
  pending?: boolean;
  status?: string;
};

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

async function createChallengeVerifier() {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  const verifier = toHex(bytes);
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  const verifierHash = toHex(new Uint8Array(digest));
  return { verifier, verifierHash };
}

function isPendingClaimError(error: unknown): boolean {
  if (error instanceof Error) {
    const err = error as Error & { status?: number; code?: string };
    if (err.status === 409 || err.status === 425) return true;
    if (err.code === "PENDING" || err.code === "CHALLENGE_PENDING") return true;
    if (/pending|not.*approved|waiting/i.test(err.message)) return true;
  }
  return false;
}

export default function NfcAuthGate({
  challengeId,
  approveMode = false,
  onVerified,
}: {
  challengeId?: string;
  approveMode?: boolean;
  onVerified?: (notice?: string) => void;
}) {
  const isPhoneApprove = approveMode || Boolean(challengeId);
  const unavailable = nfcUnavailable();

  const [pin, setPin] = useState("");
  const [busy, setBusy] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [rotationNotice, setRotationNotice] = useState("");
  const [error, setError] = useState("");
  const [approved, setApproved] = useState(false);

  const [qrLoading, setQrLoading] = useState(false);
  const [qrChallenge, setQrChallenge] = useState<{
    challengeId: string;
    expiresAt: string;
    url: string;
  } | null>(null);

  const operationRef = useRef<NfcOperation | null>(null);
  const pollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const challengeAbortRef = useRef<AbortController | null>(null);
  const mountedRef = useRef(true);

  function abortNfc() {
    const current = operationRef.current;
    operationRef.current = null;
    if (current) {
      current.reader.onreading = null;
      current.reader.onreadingerror = null;
      current.controller.abort();
    }
  }

  function stopDesktopChallenge() {
    if (pollTimerRef.current !== null) {
      clearTimeout(pollTimerRef.current);
      pollTimerRef.current = null;
    }
    if (challengeAbortRef.current) {
      challengeAbortRef.current.abort();
      challengeAbortRef.current = null;
    }
  }

  useEffect(() => {
    mountedRef.current = true;
    function handleVisibilityChange() {
      if (document.hidden && operationRef.current) {
        abortNfc();
        setBusy(false);
        setStatusMessage(
          "NFC stopped because the page is no longer visible. Start again when you return.",
        );
      }
    }
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      mountedRef.current = false;
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      abortNfc();
      stopDesktopChallenge();
    };
  }, []);

  function cancelNfc() {
    abortNfc();
    setBusy(false);
    setStatusMessage("NFC cancelled. Start again when you are ready.");
  }

  function cancelDesktopChallenge() {
    stopDesktopChallenge();
    setQrLoading(false);
    setQrChallenge(null);
    setStatusMessage("");
    setError("");
  }

  async function tapCard() {
    if (pin.length < 6 || pin.length > 32) {
      setError("Enter your 6–32 character Admin NFC PIN before tapping your card.");
      return;
    }
    if (isPhoneApprove && !challengeId) {
      setError("Missing desktop sign-in challenge ID.");
      return;
    }

    abortNfc();
    setError("");
    setRotationNotice("");
    setStatusMessage("");

    let current: NfcOperation | undefined;
    try {
      const controller = new AbortController();
      const reader = createNfcReader();
      current = { controller, reader };
      operationRef.current = current;
      setBusy(true);

      const active = current;
      let handling = false;

      active.reader.onreadingerror = () => {
        if (operationRef.current === active) {
          setError("Could not read card. Hold your NTAG215 card steady against the NFC antenna.");
        }
      };

      active.reader.onreading = async (event) => {
        if (operationRef.current !== active || handling) return;
        handling = true;
        setError("");
        setStatusMessage("Reading security key…");

        try {
          const payload = parseAdminNfcPayload(event.message.records);
          const uid = event.serialNumber || undefined;
          setStatusMessage(isPhoneApprove ? "Approving desktop sign-in…" : "Signing in with NTAG215 card…");

          const body = JSON.stringify({
            payload,
            pin,
            ...(uid ? { uid } : {}),
          });

          let credentialId: string;
          let nextPayload: string;
          let token: string | undefined;

          if (isPhoneApprove && challengeId) {
            const res = await request<ApproveResponse>(
              `/auth/admin-nfc/desktop-challenge/${encodeURIComponent(challengeId)}/approve`,
              { method: "POST", body, signal: active.controller.signal },
            );
            credentialId = res.credentialId;
            nextPayload = res.nextPayload;
          } else {
            const res = await request<LoginResponse>("/auth/admin-nfc/login", {
              method: "POST",
              body,
              signal: active.controller.signal,
            });
            credentialId = res.credentialId;
            nextPayload = res.nextPayload;
            token = res.token;
          }

          if (active.controller.signal.aborted || operationRef.current !== active) return;

          let pendingRotationMsg = "";
          setStatusMessage("Rotating card key — keep card against phone…");
          try {
            await writeAdminNfcPayload(active.reader, nextPayload, active.controller.signal);
            if (!active.controller.signal.aborted) {
              await request("/auth/admin-nfc/rotate-confirm", {
                method: "POST",
                body: JSON.stringify({ credentialId, payload: nextPayload }),
                signal: active.controller.signal,
              });
            }
          } catch {
            if (active.controller.signal.aborted) return;
            pendingRotationMsg =
              "Signed in, but the card was moved away before key rotation finished. Rotation will finish automatically on your next tap.";
          }

          if (active.controller.signal.aborted || operationRef.current !== active) return;

          if (pendingRotationMsg) setRotationNotice(pendingRotationMsg);

          if (isPhoneApprove) {
            setApproved(true);
            setStatusMessage("Desktop sign-in approved.");
            setPin("");
            onVerified?.(pendingRotationMsg || undefined);
          } else if (token) {
            api.setNfcToken?.(token);
            setPin("");
            onVerified?.(pendingRotationMsg || undefined);
          }
        } catch (err) {
          if (operationRef.current === active && !active.controller.signal.aborted) {
            setError(nfcError(err));
            setStatusMessage("");
          }
        } finally {
          if (operationRef.current === active) {
            abortNfc();
            setBusy(false);
          }
        }
      };

      setStatusMessage("Hold your NTAG215 card against your unlocked Android phone.");
      await active.reader.scan({ signal: active.controller.signal });
    } catch (err) {
      if (!current || operationRef.current === current) {
        abortNfc();
        setBusy(false);
        setStatusMessage("");
        setError(nfcError(err));
      }
    }
  }

  async function startDesktopQr() {
    stopDesktopChallenge();
    setError("");
    setStatusMessage("");
    setQrLoading(true);

    const controller = new AbortController();
    challengeAbortRef.current = controller;

    try {
      const { verifier, verifierHash } = await createChallengeVerifier();
      if (controller.signal.aborted || !mountedRef.current) return;

      const challenge = await request<ChallengeResponse>("/auth/admin-nfc/desktop-challenge", {
        method: "POST",
        body: JSON.stringify({ verifierHash }),
        signal: controller.signal,
      });
      if (controller.signal.aborted || !mountedRef.current) return;

      const approveUrl = `${window.location.origin}/nfc-login?c=${encodeURIComponent(challenge.challengeId)}`;
      setQrChallenge({
        challengeId: challenge.challengeId,
        expiresAt: challenge.expiresAt,
        url: approveUrl,
      });
      setQrLoading(false);
      setStatusMessage("Scan this QR code with your Android phone and tap your NTAG215 card.");

      const poll = async () => {
        if (controller.signal.aborted || !mountedRef.current) return;
        try {
          const claimed = await request<ClaimResponse>(
            `/auth/admin-nfc/desktop-challenge/${encodeURIComponent(challenge.challengeId)}/claim`,
            {
              method: "POST",
              body: JSON.stringify({ verifier }),
              signal: controller.signal,
            },
          );
          if (controller.signal.aborted || !mountedRef.current) return;

          if (claimed.token) {
            stopDesktopChallenge();
            api.setNfcToken?.(claimed.token);
            setQrChallenge(null);
            onVerified?.();
            return;
          }
        } catch (err) {
          if (controller.signal.aborted || !mountedRef.current) return;
          if (!isPendingClaimError(err)) {
            stopDesktopChallenge();
            setQrChallenge(null);
            setStatusMessage("");
            setError(
              err instanceof Error
                ? err.message
                : "Sign-in challenge expired. Generate a new QR code.",
            );
            return;
          }
        }

        if (Date.now() >= new Date(challenge.expiresAt).getTime()) {
          stopDesktopChallenge();
          setQrChallenge(null);
          setStatusMessage("");
          setError("Sign-in QR expired. Generate a new QR code to try again.");
          return;
        }

        pollTimerRef.current = setTimeout(() => {
          void poll();
        }, 2000);
      };

      pollTimerRef.current = setTimeout(() => {
        void poll();
      }, 2000);
    } catch (err) {
      if (!controller.signal.aborted && mountedRef.current) {
        setQrLoading(false);
        setQrChallenge(null);
        setError(err instanceof Error ? err.message : "Could not start QR NFC sign-in.");
      }
    }
  }

  return (
    <section
      className={isPhoneApprove ? "nfc-gate nfc-approve-page" : "nfc-login-panel"}
      aria-labelledby="nfc-auth-title"
    >
      {isPhoneApprove && <Brand />}

      <div className={isPhoneApprove ? "nfc-gate-card" : "nfc-login-card"}>
        <div className="nfc-gate-header">
          <span className="nfc-gate-badge">
            <ShieldCheck size={18} weight="fill" />
            Hardware Key Sign-In
          </span>
        </div>

        <h2 id="nfc-auth-title">
          {isPhoneApprove ? "Approve desktop sign-in" : "Sign in with NFC Card"}
        </h2>
        <p className="nfc-gate-subtitle">
          {isPhoneApprove
            ? "Enter your Admin NFC PIN and tap your registered NTAG215 card on this Android phone to unlock the desktop session."
            : "Use an enrolled NTAG215 security card instead of email and password."}
        </p>

        {isPhoneApprove && !challengeId ? (
          <div className="nfc-gate-section">
            <ErrorMessage message="This sign-in link is missing a challenge ID (?c=...). Scan the QR code on your desktop screen again." />
            <Link to="/admin" className="button secondary">
              Back to sign in
            </Link>
          </div>
        ) : approved ? (
          <div className="nfc-gate-success" role="status">
            <CheckCircle size={28} weight="fill" />
            <div>
              <strong>Desktop sign-in approved</strong>
              <p>Your desktop browser will enter Admin automatically within a couple of seconds.</p>
            </div>
            {rotationNotice && (
              <p className="notice nfc-warning">
                <Warning size={18} />
                {rotationNotice}
              </p>
            )}
            <Link to="/admin" className="button secondary">
              Open Admin on this phone
            </Link>
          </div>
        ) : !unavailable ? (
          <div className="nfc-gate-section">
            <label className="field">
              Admin NFC PIN
              <input
                type="password"
                aria-label="Admin NFC PIN"
                autoComplete="current-password"
                minLength={6}
                maxLength={32}
                placeholder="Enter 6–32 character PIN"
                value={pin}
                disabled={busy}
                onChange={(e) => setPin(e.target.value)}
              />
            </label>

            <div className="nfc-gate-actions">
              <button
                type="button"
                className="button secondary"
                disabled={busy}
                onClick={() => void tapCard()}
              >
                <ContactlessPayment size={18} />
                {busy ? "Waiting for card…" : "Tap NTAG215 Card"}
              </button>
              {busy && (
                <button
                  type="button"
                  className="button secondary"
                  onClick={cancelNfc}
                >
                  <X size={16} />
                  Cancel NFC
                </button>
              )}
            </div>
          </div>
        ) : isPhoneApprove ? (
          <div className="nfc-gate-section">
            <p className="notice">{unavailable}</p>
            <Link to="/admin" className="button secondary">
              Back to sign in
            </Link>
          </div>
        ) : (
          <div className="nfc-gate-section">
            {!qrChallenge ? (
              <div className="nfc-gate-actions">
                <button
                  type="button"
                  className="button secondary nfc-qr-trigger"
                  disabled={qrLoading}
                  onClick={() => void startDesktopQr()}
                >
                  <QrCode size={18} />
                  {qrLoading ? "Generating QR…" : "Sign in with Phone NFC (QR)"}
                </button>
              </div>
            ) : (
              <div className="nfc-qr-panel">
                <div className="nfc-qr-box">
                  <QRCodeSVG
                    value={qrChallenge.url}
                    size={210}
                    level="M"
                    marginSize={2}
                    role="img"
                    aria-label="Desktop NFC sign-in QR code"
                  />
                </div>
                <p className="nfc-qr-url" aria-label="Approval URL">
                  {qrChallenge.url}
                </p>
                <div className="nfc-gate-actions">
                  <button
                    type="button"
                    className="button secondary"
                    onClick={cancelDesktopChallenge}
                  >
                    <X size={16} />
                    Cancel QR sign-in
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {statusMessage && !approved && (
          <p className="nfc-message" role="status">
            {statusMessage}
          </p>
        )}
        {rotationNotice && !approved && (
          <p className="notice nfc-warning" role="status">
            <Warning size={18} />
            {rotationNotice}
          </p>
        )}
        <ErrorMessage message={error} />
      </div>
    </section>
  );
}
