import { useState, type ReactNode } from "react";
import { QRCodeSVG } from "qrcode.react";
import { credentialStatus, qrProfileUrl, type Reporter } from "../domain";
import {
  downloadAuthorityLetterPdf,
  formatAuthorityDate,
} from "../authority-letter-pdf";
import { ErrorMessage } from "./common";
import ReporterCard from "./ReporterCard";

export default function AuthorityLetter({
  reporter,
  membershipStatus,
  children,
}: {
  reporter: Reporter;
  membershipStatus: string;
  children?: ReactNode;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const credStatus = credentialStatus(reporter);
  const active = credStatus === "active" && membershipStatus === "active";

  async function onDownload() {
    setBusy(true);
    setError("");
    try {
      await downloadAuthorityLetterPdf(reporter, membershipStatus);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (!active) {
    return (
      <section className="authority-letter-section member-details">
        <h1>E-authority letter</h1>
        <p className="notice" role="status">
          Your E-authority letter is currently unavailable because both your
          reporter credential ({credStatus}) and membership ({membershipStatus})
          must be active to view or download it.
        </p>
        {children}
      </section>
    );
  }

  const serial = reporter.serial_number || "—";

  return (
    <section className="authority-letter-section">
      <h1>Your e-authority letter</h1>
      <div className="authority-letter-actions">
        <button
          type="button"
          className="button primary"
          disabled={busy}
          onClick={() => void onDownload()}
        >
          {busy ? "Preparing PDF…" : "Download Authority Letter (PDF)"}
        </button>
      </div>
      <ErrorMessage message={error} />
      <div
        className="authority-sheet"
        dir="ltr"
        aria-label="E-authority letter preview"
      >
        <span className="authority-field authority-card-no" title={serial}>
          {serial}
        </span>
        <span className="authority-field authority-issue-date">
          {formatAuthorityDate(reporter.issue_date)}
        </span>
        <span className="authority-field authority-expiry-date">
          {formatAuthorityDate(reporter.expiry_date)}
        </span>
        <div className="authority-cards">
          <ReporterCard reporter={reporter} language="en" />
        </div>
        <div className="authority-qr">
          <QRCodeSVG
            value={qrProfileUrl(reporter.id)}
            size={256}
            level="M"
            marginSize={1}
            role="img"
            aria-label="QR code for reporter verification"
          />
        </div>
      </div>
    </section>
  );
}
