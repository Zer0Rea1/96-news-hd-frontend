import { useEffect, useState } from "react";
import { memberRequest } from "../member-api";
import { ErrorMessage } from "./common";

type Options = {
  paymentsEnabled: boolean;
  instructions: string;
  accounts: { name: string; number: string; title: string }[];
  cardRenewalFee?: number;
};

export default function CardRenewal({
  application,
  expiryDate,
  fee = 400,
  onSubmitted,
}: {
  application: {
    version: number;
    card_renewal_status?: "pending" | "rejected" | null;
    card_rejection_reason?: string;
  };
  expiryDate: string;
  fee?: number;
  onSubmitted: () => void;
}) {
  const [open, setOpen] = useState(application.card_renewal_status === "rejected");
  const [options, setOptions] = useState<Options | null>(null);
  const [receipt, setReceipt] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);

  const today = new Date().toISOString().slice(0, 10);
  const daysLeft = Math.ceil((Date.parse(expiryDate) - Date.parse(today)) / 86_400_000);
  const canRenew = daysLeft <= 30;

  useEffect(() => {
    if (application.card_renewal_status === "rejected") setOpen(true);
  }, [application.card_renewal_status]);

  useEffect(() => {
    if (!open && application.card_renewal_status !== "rejected") return;
    let alive = true;
    setError("");
    void fetch("/api/membership/options")
      .then(async (response) => {
        const body = await response.json();
        if (!response.ok) throw new Error(body.error || "Payment information is unavailable.");
        return body as Options;
      })
      .then((value) => {
        if (alive) setOptions(value);
      })
      .catch((e) => {
        if (alive) setError((e as Error).message);
      });
    return () => {
      alive = false;
    };
  }, [open, refresh, application.card_renewal_status]);

  if (!canRenew && !application.card_renewal_status) {
    return null;
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    if (!receipt || !["image/jpeg", "image/png", "image/webp"].includes(receipt.type) || receipt.size > 4 * 1024 * 1024) {
      setError("Choose a JPG, PNG or WebP receipt up to 4 MB.");
      return;
    }
    setBusy(true);
    try {
      const body = new FormData();
      body.set("proof", receipt);
      body.set("version", String(application.version));
      await memberRequest("/card-renewal", { method: "POST", body });
      onSubmitted();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const effectiveFee = options?.cardRenewalFee ?? fee;

  return (
    <section className="member-renewal card-renewal">
      <h2>Renew reporter card</h2>
      <p>Card validity is separate from monthly membership. An approved card renewal extends your printed card expiry date by 1 year.</p>
      {application.card_renewal_status === "pending" ? (
        <p role="status">Your card renewal payment is under review. Your card will be extended by 1 year after newsroom approval.</p>
      ) : !open ? (
        <div className="application-review-actions">
          <button className="button primary" onClick={() => setOpen(true)}>
            Renew card
          </button>
        </div>
      ) : (
        <>
          {application.card_renewal_status === "rejected" && (
            <p role="alert">
              Card renewal rejected: {application.card_rejection_reason || "Check your payment details."}. Upload a corrected receipt below.
            </p>
          )}
          <button className="button secondary" disabled={busy} onClick={() => setOpen(false)}>
            Close payment
          </button>
          {!options ? (
            !error && <p role="status">Loading payment information…</p>
          ) : !options.paymentsEnabled ? (
            <p>Payment collection is currently closed. Contact the newsroom about renewing your card.</p>
          ) : (
            <>
              <p><strong>PKR {effectiveFee.toLocaleString()} for 1-year card extension</strong></p>
              <p className="renewal-instructions" dir="auto">{options.instructions}</p>
              <dl>
                {options.accounts.map((account) => (
                  <div key={account.number}>
                    <dt>{account.name}</dt>
                    <dd><bdi>{account.number}</bdi> · {account.title}</dd>
                  </div>
                ))}
              </dl>
              <form onSubmit={submit}>
                <label className="field">
                  Card renewal payment receipt
                  <input
                    type="file"
                    required
                    accept="image/jpeg,image/png,image/webp"
                    disabled={busy}
                    onChange={(e) => setReceipt(e.target.files?.[0] || null)}
                  />
                </label>
                <p>JPG, PNG or WebP, up to 4 MB. Only the administration can view your receipt.</p>
                <button className="button primary" disabled={busy}>
                  {busy ? "Uploading…" : "Submit card renewal receipt"}
                </button>
              </form>
            </>
          )}
        </>
      )}
      <ErrorMessage message={error} />
      {error && !options && (
        <button className="button secondary" onClick={() => setRefresh((v) => v + 1)}>
          Retry payment information
        </button>
      )}
    </section>
  );
}
