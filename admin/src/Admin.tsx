import { useEffect, useRef, useState } from "react";
import { Link, Navigate, NavLink, Route, Routes, useLocation } from "react-router-dom";
import type { Session } from "@supabase/supabase-js";
import {
  UsersThree,
  Newspaper,
  Tag,
  IdentificationCard,
  ArrowUpRight,
  Plus,
  MagnifyingGlass,
  CaretDown,
  CaretLeft,
  CaretRight,
  DotsThree,
  PencilSimple,
  QrCode,
  Trash,
  SignOut,
  ShieldCheck,
  CheckCircle,
  Clock,
  ArrowRight,
  ContactlessPayment,
  X,
  List,
  ArrowClockwise,
  Globe,
  ShareNetwork,
} from "@phosphor-icons/react";
import { configured, supabase, request, loadReporters } from "./api";
import * as api from "./api";
import {
  credentialStatus,
  expiringSoon,
  publicReporter,
  profileUrl,
  type Reporter,
  type ReporterInput,
  type RenewalInput,
} from "./domain";
import {
  Avatar,
  Brand,
  ErrorMessage,
  Status,
  formatDate,
} from "./components/common";
import NewsWorkspace, { NewsTags } from "./components/NewsWorkspace";
import Dialog from "./components/Dialog";
import ReporterForm from "./components/ReporterForm";
import QRCodeDialog from "./components/QRCodeDialog";
import RenewDialog from "./components/RenewDialog";
import NfcTools from "./components/NfcTools";
import Accounts from "./components/Accounts";
import PaymentSettings from "./components/PaymentSettings";
import MembershipRoles from "./components/MembershipRoles";
import Applications from "./components/Applications";
import ActivityLog from "./components/ActivityLog";
import BulkQRCodeDialog from "./components/BulkQRCodeDialog";
import { ProfileContent } from "./components/Profile";
import NfcAuthGate from "./components/NfcAuthGate";
import SecurityKeys from "./components/SecurityKeys";

function Login({ onNfcSignedIn }: { onNfcSignedIn: (notice?: string) => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase) {
      setError(
        "The workspace has not been connected. Ask your administrator to configure Supabase.",
      );
      return;
    }
    setBusy(true);
    setError("");
    try {
      const { error } = await supabase!.auth.signInWithPassword({
        email,
        password,
      });
      if (error) throw error;
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function loginWithGoogle() {
    if (!supabase) return;
    setBusy(true);
    setError("");
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: window.location.origin },
      });
      if (error) throw error;
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="login-page">
      <main className="login-main">
        <div className="login-form">
          <Brand />

          <h2>Sign in</h2>
          <p>Sign in to manage news, tags, and reporters.</p>
          <form onSubmit={submit}>
            <label className="field">
              Email address
              <input
                type="email"
                autoComplete="username"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>
            <label className="field">
              Password
              <input
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>
            <ErrorMessage message={error} />
            {!configured && (
              <p className="notice">
                Admin sign-in is unavailable until the Supabase publishable key
                is configured.
              </p>
            )}
            <button className="button primary" disabled={busy || !configured}>
              {busy ? "Signing in…" : "Sign in"}
              <ArrowRight size={18} />
            </button>
            <button
              type="button"
              className="button secondary google-btn"
              disabled={busy || !configured}
              onClick={() => void loginWithGoogle()}
            >
              <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"/>
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"/>
              </svg>
              <span>Sign in with Google</span>
            </button>
          </form>
          <div className="login-divider">
            <span>or</span>
          </div>
          <NfcAuthGate onVerified={onNfcSignedIn} />
          <div className="login-help">
            Access is limited to the 96 News HD owner account.
          </div>
        </div>
      </main>
    </div>
  );
}
function Admin({
  session,
  nfcSessionKey,
  initialToast = "",
  onSignedOut,
}: {
  session: Session | null;
  nfcSessionKey: number;
  initialToast?: string;
  onSignedOut: () => void;
}) {
  const [isAdmin, setIsAdmin] = useState(false);
  const [ownerChecked, setOwnerChecked] = useState(false);
  const [reporters, setReporters] = useState<Reporter[]>([]);
  const [loading, setLoading] = useState(configured || nfcSessionKey > 0);
  const [error, setError] = useState("");
  const [toast, setToast] = useState(initialToast);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [city, setCity] = useState("all");
  const [page, setPage] = useState(1);
  const [nfcMatch, setNfcMatch] = useState<{ id: string } | null>(null);
  const nfcRow = useRef<HTMLTableRowElement>(null);
  const [modal, setModal] = useState<
    "new" | "edit" | "qr" | "profile" | "delete" | "renew" | "bulk-qr" | null
  >(null);
  const [selected, setSelected] = useState<Reporter | undefined>();
  const [menu, setMenu] = useState<string | null>(null);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [modalError, setModalError] = useState("");
  async function reload() {
    setLoading(true);
    setError("");
    try {
      setReporters(await loadReporters());
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    const controller = new AbortController();
    setOwnerChecked(false);
    request<{ owner: boolean }>("/admin/session", { signal: controller.signal }).then(result => {
      if (controller.signal.aborted) return;
      setIsAdmin(result.owner === true);
      if (result.owner) void reload();
    }).catch(failure => {
      if (!controller.signal.aborted) setError((failure as Error).message);
    }).finally(() => {
      if (!controller.signal.aborted) setOwnerChecked(true);
    });
    return () => controller.abort();
  }, [session?.access_token, nfcSessionKey]);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(""), 4000);
    return () => clearTimeout(timer);
  }, [toast]);
  useEffect(() => {
    if (!menu) return;
    const close = () => setMenu(null);
    document.addEventListener("click", close);
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenu(null);
    };
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("click", close);
      document.removeEventListener("keydown", key);
    };
  }, [menu]);
  async function save(input: ReporterInput, id?: string) {
    const row = await request<Reporter>(
      `/admin/reporters${id ? `/${id}` : ""}`,
      {
        method: id ? "PUT" : "POST",
        body: JSON.stringify(input),
      },
    );
    setReporters(
      id ? reporters.map((r) => (r.id === id ? row : r)) : [row, ...reporters],
    );
    setSelected(row);
    setToast(id ? "Reporter details updated." : "Reporter profile created.");
  }
  async function remove() {
    if (!selected) return;
    setDeleting(true);
    setModalError("");
    try {
      await request(`/admin/reporters/${selected.id}`, { method: "DELETE" });
      setReporters(reporters.filter((r) => r.id !== selected.id));
      setSelected(undefined);
      setModal(null);
      setToast("Reporter deleted. Their card link is now unavailable.");
    } catch (e) {
      setModalError((e as Error).message);
    } finally {
      setDeleting(false);
    }
  }
  async function renew(input: RenewalInput) {
    if (!selected) return;
    const row = await request<Reporter>(`/admin/reporters/${selected.id}/renew`, {
      method: "POST",
      body: JSON.stringify(input),
    });
    setReporters(current => current.map(reporter => reporter.id === row.id ? row : reporter));
    setSelected(row);
    setToast("Credential renewed. Their profile link and QR code stay the same.");
  }
  async function sharePublicUrl(reporter: Reporter) {
    setMenu(null);
    const url = profileUrl(reporter.id);
    try {
      if (navigator.share) {
        await navigator.share({ title: `${reporter.name} | 96 News HD`, url });
        setToast("Public profile link shared.");
      } else {
        await navigator.clipboard.writeText(url);
        setToast("Public profile URL copied.");
      }
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError"))
        setError(
          "Could not share the link. You can copy it from Generate QR code.",
        );
    }
  }
  function open(kind: typeof modal, row?: Reporter) {
    setSelected(row);
    setModal(kind);
    setModalError("");
    setMenu(null);
  }
  function closeModal() {
    if (!deleting) setModal(null);
  }
  async function identifyNfcReporter(id: string, signal: AbortSignal) {
    const fresh = await loadReporters(signal);
    if (signal.aborted) throw new DOMException("NFC lookup cancelled", "AbortError");
    const index = fresh.findIndex(reporter => reporter.id === id);
    if (index < 0) throw new Error("This card’s reporter is no longer in the directory. Refresh the directory or check the card’s profile link.");
    setReporters(fresh); setSearch(""); setFilter("all"); setCity("all");
    setPage(Math.floor(index / 6) + 1); setMenu(null); setNfcMatch({ id });
    return fresh[index];
  }
  const counts = {
    all: reporters.length,
    active: reporters.filter((r) => credentialStatus(r) === "active").length,
    expired: reporters.filter((r) => credentialStatus(r) === "expired").length,
    draft: reporters.filter((r) => r.status === "draft").length,
    expiring: reporters.filter((r) => expiringSoon(r)).length,
  };
  const filtered = reporters.filter(
    (r) =>
      `${r.name} ${r.designation} ${r.city} ${r.card_number} ${r.serial_number ?? ""}`
        .toLowerCase()
        .includes(search.toLowerCase()) &&
      (filter === "all" || (filter === "expiring" ? expiringSoon(r) : credentialStatus(r) === filter)) &&
      (city === "all" || r.city === city),
  );
  const totalPages = Math.max(1, Math.ceil(filtered.length / 6));
  const currentPage = Math.min(page, totalPages);
  const visible = filtered.slice((currentPage - 1) * 6, currentPage * 6);
  useEffect(() => {
    if (nfcMatch && nfcRow.current) {
      nfcRow.current.scrollIntoView({ block: "center", behavior: "auto" });
      nfcRow.current.focus({ preventScroll: true });
    }
  }, [nfcMatch, currentPage]);
  return (
    <div className="app-shell">
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <aside className={`sidebar ${mobileMenu ? "sidebar-open" : ""}`}>
        <Link to="/admin" className="brand-link">
          <Brand />
        </Link>
        <button
          className="mobile-close icon-button"
          onClick={() => setMobileMenu(false)}
          aria-label="Close navigation"
        >
          <X />
        </button>

        <nav aria-label="Main navigation">
          <NavLink to="/admin/news" onClick={() => setMobileMenu(false)}><Newspaper size={21} />News</NavLink>
          <NavLink to="/admin/tags" onClick={() => setMobileMenu(false)}><Tag size={21} />Tags</NavLink>
          <NavLink to="/admin" end onClick={() => setMobileMenu(false)}>
            <UsersThree size={21} />
            Reporters<span className="nav-count">{counts.all}</span>
          </NavLink>
          <NavLink to="/admin/payment-settings" onClick={() => setMobileMenu(false)}><ContactlessPayment size={21} />Payment information</NavLink>
          <NavLink to="/admin/membership-roles" onClick={() => setMobileMenu(false)}><IdentificationCard size={21} />Membership roles</NavLink>
          <NavLink to="/admin/accounts" onClick={() => setMobileMenu(false)}><UsersThree size={21} />Accounts</NavLink>
          <NavLink to="/admin/applications" onClick={() => setMobileMenu(false)}><ContactlessPayment size={21} />Applications</NavLink>
          <NavLink to="/admin/activity" onClick={() => setMobileMenu(false)}>
            <Clock size={21} />
            Activity log
          </NavLink>
          <NavLink to="/admin/security" onClick={() => setMobileMenu(false)}>
            <ShieldCheck size={21} />
            Security
          </NavLink>
        </nav>
        <div className="sidebar-bottom">
          <div className="workspace-user">
            <div className="user-avatar">N</div>
            <div>
              <strong>96 News HD</strong>
              <span>News administration</span>
            </div>
          </div>
        </div>
      </aside>
      {mobileMenu && (
        <div className="mobile-backdrop" onClick={() => setMobileMenu(false)} />
      )}
      <div className="workspace">
        <header className="topbar">
          <div>
            <button
              className="icon-button mobile-toggle"
              aria-label="Open navigation"
              onClick={() => setMobileMenu(true)}
            >
              <List size={23} />
            </button>
            <span className="breadcrumb">
              Workspace <span>/</span> <strong>Admin</strong>
            </span>
          </div>
          <div className="topbar-right">
            <span className="connection connected">
              <span />
              API connected
            </span>
            {(configured || nfcSessionKey > 0) && (
              <button
                className="icon-button"
                aria-label="Sign out"
                onClick={() => {
                  void (async () => {
                    if (api.getNfcToken?.()) {
                      try {
                        await request("/admin/nfc/logout", { method: "POST" });
                      } catch {
                        /* Best-effort server logout before clearing local session. */
                      }
                    }
                    api.clearNfcToken?.();
                    setIsAdmin(false);
                    onSignedOut();
                    if (supabase && session) {
                      const { error } = await supabase.auth.signOut();
                      if (error) setError(error.message);
                    }
                  })();
                }}
              >
                <SignOut size={21} />
              </button>
            )}
            <div
              className="admin-avatar"
              title={session?.user.email || "Administrator"}
            >
              AD
            </div>
          </div>
        </header>
        <main id="main" className="main-content">
          {!ownerChecked ? <div className="loading" role="status">Checking owner access…</div> : !isAdmin ? (
            <div className="empty-state">
              <ShieldCheck size={40} />
              <h1>Administrator access required</h1>
              <p>
                This workspace is limited to the existing 96 News HD owner account.
              </p>
            </div>
          ) : (
            <>
              <ErrorMessage message={error} />
              {error && (
                <button
                  className="button secondary"
                  onClick={() => void reload()}
                >
                  <ArrowClockwise />
                  Try again
                </button>
              )}
              <Routes>
                <Route path="payment-settings" element={<PaymentSettings />} />
                <Route path="membership-roles" element={<MembershipRoles />} />
                <Route path="accounts" element={<Accounts />} />
                <Route path="applications" element={<Applications />} />
                <Route path="news" element={<NewsWorkspace />} />
                <Route path="tags" element={<NewsTags />} />
                <Route
                  index
                  element={
                    <>
                      <div className="page-heading directory-heading">
                        <div>

                          <h1>
                            Reporter directory<span>.</span>
                          </h1>
                          <p>Manage profiles, credentials, and card links.</p>
                        </div>
                        <div className="directory-heading-actions">
                        <button className="button secondary" disabled={loading || !reporters.length} onClick={() => open("bulk-qr")}>
                          <QrCode size={18} />
                          Bulk QR download
                        </button>
                        <button
                          className="button primary"
                          onClick={() => open("new")}
                        >
                          <Plus size={18} />
                          Add reporter
                        </button>
                        </div>
                      </div>
                      <NfcTools reporters={reporters} onRead={identifyNfcReporter} onScanStart={() => setNfcMatch(null)} />
                      <div className="reporter-counts" aria-label="Reporter status filters">
                        {([['all', 'All', counts.all], ['active', 'Active', counts.active], ['expired', 'Expired', counts.expired], ['draft', 'Drafts', counts.draft]] as const).map(([value, label, count]) => <button key={value} className={filter === value ? 'selected' : ''} aria-pressed={filter === value} onClick={() => { setFilter(value); setPage(1); }}>{label}<span>{loading ? '…' : count}</span></button>)}
                      </div>
                      {!loading && counts.expiring > 0 && (
                        <aside className="expiry-notice" aria-label="Expiry reminders">
                          <Clock size={22} />
                          <div><strong>{counts.expiring} {counts.expiring === 1 ? "credential expires" : "credentials expire"} within 30 days</strong><p>Review and renew these credentials before they expire.</p></div>
                          <button className="button secondary compact" onClick={() => { setFilter("expiring"); setPage(1); }}>Review expiring credentials</button>
                        </aside>
                      )}
                      <div className="directory-grid">
                        <section
                          className="directory-panel"
                          aria-label="Reporter directory"
                        >
                          <div className="panel-heading">
                            <div>
                              <h2>
                                All reporters <span>{filtered.length}</span>
                              </h2>
                              <p></p>
                            </div>
                            <button
                              className="icon-button"
                              onClick={() => void reload()}
                              aria-label="Refresh reporters"
                            >
                              <ArrowClockwise size={18} />
                            </button>
                          </div>
                          <div className="directory-tools">
                            <label className="search-field">
                              <MagnifyingGlass size={18} />
                              <input
                                aria-label="Search reporters"
                                placeholder="Search name, city or card ID…"
                                value={search}
                                onChange={(e) => {
                                  setSearch(e.target.value);
                                  setPage(1);
                                }}
                              />
                              {search && (
                                <button
                                  className="icon-button"
                                  aria-label="Clear search"
                                  onClick={() => setSearch("")}
                                >
                                  <X size={15} />
                                </button>
                              )}
                            </label>
                            <label className="select-wrap">
                              <MapIcon />
                              <select
                                aria-label="Filter by city"
                                value={city}
                                onChange={(e) => {
                                  setCity(e.target.value);
                                  setPage(1);
                                }}
                              >
                                <option value="all">All cities</option>
                                {[...new Set(reporters.map((r) => r.city))]
                                  .sort()
                                  .map((c) => (
                                    <option key={c}>{c}</option>
                                  ))}
                              </select>
                              <CaretDown size={13} />
                            </label>
                          </div>
                          <div
                            className="filter-tabs"
                            role="group"
                            aria-label="Filter by credential status"
                          >
                            {[
                              "all",
                              "active",
                              "expiring",
                              "expired",
                              "draft",
                              "revoked",
                              "scheduled",
                            ].map((s) => (
                              <button
                                key={s}
                                className={filter === s ? "selected" : ""}
                                onClick={() => {
                                  setFilter(s);
                                  setPage(1);
                                }}
                              >
                                {s === "all"
                                  ? "All reporters"
                                  : s === "expiring" ? "Expiring soon"
                                  : s[0].toUpperCase() + s.slice(1)}
                              </button>
                            ))}
                          </div>
                          <div className="table-scroll">
                            <table>
                              <thead>
                                <tr>
                                  <th>REPORTER</th>
                                  <th>CITY</th>
                                  <th>STATUS</th>
                                  <th>EXPIRY DATE</th>
                                  <th>
                                    <span className="visually-hidden">
                                      Actions
                                    </span>
                                  </th>
                                </tr>
                              </thead>
                              <tbody>
                                {!loading &&
                                  visible.map((r) => (
                                    <tr key={r.id} className={nfcMatch?.id === r.id ? "nfc-match" : undefined} ref={nfcMatch?.id === r.id ? nfcRow : undefined} tabIndex={nfcMatch?.id === r.id ? -1 : undefined}>
                                      <td>
                                        <button
                                          className="reporter-name"
                                          onClick={() => open("profile", r)}
                                        >
                                          <Avatar reporter={r} />
                                          <span>
                                            <strong>{r.name}</strong>
                                            {nfcMatch?.id === r.id && <span className="nfc-match-label">NFC match</span>}
                                            <small>
                                              {r.designation}
                                              <span className="card-id">
                                                96-{r.card_number}
                                              </span>
                                            </small>
                                          </span>
                                        </button>
                                      </td>
                                      <td className="city-cell">{r.city}</td>
                                      <td>
                                        <Status reporter={r} />
                                      </td>
                                      <td className="date-cell">
                                        {formatDate(r.expiry_date)}
                                        {expiringSoon(r) && <small className="expiring-label">Expires within 30 days</small>}
                                      </td>
                                      <td className="row-action">
                                        <button
                                          className="icon-button"
                                          aria-label={`Actions for ${r.name}`}
                                          aria-expanded={menu === r.id}
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            setMenu(
                                              menu === r.id ? null : r.id,
                                            );
                                          }}
                                        >
                                          <DotsThree size={23} weight="bold" />
                                        </button>
                                        {menu === r.id && (
                                          <div className="action-menu">
                                            <button
                                              onClick={() => open("edit", r)}
                                            >
                                              <PencilSimple />
                                              Edit
                                            </button>
                                            {r.status === "active" && (
                                              <button onClick={() => open("renew", r)}>
                                                <ArrowClockwise />
                                                Renew credentials
                                              </button>
                                            )}
                                            <button
                                              onClick={() => open("qr", r)}
                                            >
                                              <QrCode />
                                              Generate QR code
                                            </button>
                                            <button
                                              onClick={() =>
                                                void sharePublicUrl(r)
                                              }
                                            >
                                              <ShareNetwork />
                                              Share public URL
                                            </button>
                                            <button
                                              className="danger-text"
                                              onClick={() => open("delete", r)}
                                            >
                                              <Trash />
                                              Delete
                                            </button>
                                          </div>
                                        )}
                                      </td>
                                    </tr>
                                  ))}
                              </tbody>
                            </table>
                          </div>
                          {loading ? (
                            <div className="loading" role="status">
                              Loading your News…
                            </div>
                          ) : !visible.length ? (
                            <div className="empty-state">
                              <MagnifyingGlass size={32} />
                              <h3>
                                {reporters.length
                                  ? "No matching reporters"
                                  : "No reporters yet."}
                              </h3>
                              <p>
                                {reporters.length
                                  ? "Try another name, city or credential status."
                                  : "Add your first reporter to create their digital credential."}
                              </p>
                              <button
                                className="button secondary"
                                onClick={() =>
                                  reporters.length
                                    ? (setSearch(""),
                                      setFilter("all"),
                                      setCity("all"))
                                    : open("new")
                                }
                              >
                                {reporters.length
                                  ? "Clear filters"
                                  : "Add reporter"}
                              </button>
                            </div>
                          ) : null}
                          <div className="table-footer">
                            <span>
                              {filtered.length
                                ? `${(currentPage - 1) * 6 + 1}-${Math.min(currentPage * 6, filtered.length)} of ${filtered.length} reporters`
                                : "0 reporters"}
                            </span>
                            <div>
                              <button
                                className="icon-button"
                                aria-label="Previous page"
                                disabled={currentPage === 1}
                                onClick={() => setPage(currentPage - 1)}
                              >
                                <CaretLeft size={16} />
                              </button>
                              <span>
                                {currentPage} / {totalPages}
                              </span>
                              <button
                                className="icon-button"
                                aria-label="Next page"
                                disabled={currentPage === totalPages}
                                onClick={() => setPage(currentPage + 1)}
                              >
                                <CaretRight size={16} />
                              </button>
                            </div>
                          </div>
                        </section>
                      </div>
                      <div className="workspace-footer">
                        <ShieldCheck size={16} />
                        <span>Official identities. Managed with care.</span>
                        <span>96 News HD Pressroom</span>
                      </div>
                    </>
                  }
                />
                <Route path="activity" element={<ActivityLog />} />
                <Route path="security" element={<SecurityKeys />} />
                <Route path="*" element={<Navigate to="/admin" replace />} />
              </Routes>
            </>
          )}
        </main>
      </div>
      {toast && (
        <div className="toast" role="status">
          <CheckCircle size={21} weight="fill" />
          {toast}
          <button
            className="icon-button"
            onClick={() => setToast("")}
            aria-label="Dismiss notification"
          >
            <X size={16} />
          </button>
        </div>
      )}
      {modal && (
        <Dialog
          label={
            modal === "new"
              ? "Add reporter"
              : modal === "edit"
                ? "Edit reporter"
                : modal === "delete"
                  ? "Delete reporter"
                  : modal === "renew"
                    ? "Renew credentials"
                    : modal === "bulk-qr"
                      ? "Bulk QR download"
                  : modal === "profile"
                    ? "Reporter profile preview"
                    : "Reporter QR code"
          }
          drawer={modal === "new" || modal === "edit"}
          wide={modal === "profile" || modal === "bulk-qr"}
          onClose={closeModal}
        >
          {modal === "new" || modal === "edit" ? (
            <ReporterForm
              reporter={modal === "edit" ? selected : undefined}
              onSave={save}
              onClose={closeModal}
            />
          ) : modal === "bulk-qr" ? (
            <BulkQRCodeDialog reporters={reporters} onClose={closeModal} />
          ) : selected && modal === "renew" ? (
            <RenewDialog reporter={selected} onSave={renew} onClose={closeModal} />
          ) : selected && modal === "qr" ? (
            <QRCodeDialog reporter={selected} onClose={closeModal} />
          ) : selected && modal === "profile" ? (
            <div className="profile-modal">
              <div className="preview-toolbar">
                <span>PROFILE PREVIEW</span>
                <div>
                  <button
                    className="button secondary compact"
                    onClick={() => setModal("edit")}
                  >
                    <PencilSimple size={16} />
                    Edit
                  </button>
                  <button
                    className="icon-button"
                    aria-label="Close preview"
                    onClick={closeModal}
                  >
                    <X size={22} />
                  </button>
                </div>
              </div>
              <ProfileContent reporter={publicReporter(selected)} preview />
            </div>
          ) : selected && modal === "delete" ? (
            <div className="delete-dialog">
              <span className="delete-icon">
                <Trash size={28} />
              </span>
              <h2>Delete {selected.name}?</h2>
              <p>
                This permanently removes the profile. Their QR code and NFC card
                will open an unavailable page. To keep the record, change their
                status to revoked instead.
              </p>
              <ErrorMessage message={modalError} />
              <div className="card-actions">
                <button
                  className="button secondary"
                  onClick={closeModal}
                  disabled={deleting}
                >
                  Keep reporter
                </button>
                <button
                  className="button danger"
                  onClick={() => void remove()}
                  disabled={deleting}
                >
                  {deleting ? "Deleting…" : "Delete permanently"}
                </button>
              </div>
            </div>
          ) : null}
        </Dialog>
      )}
    </div>
  );
}
function MapIcon() {
  return <Globe size={16} />;
}
export default function AdminEntry() {
  const location = useLocation();
  const [session, setSession] = useState<Session | null>(null);
  const [checking, setChecking] = useState(configured);
  const [nfcSignedIn, setNfcSignedIn] = useState(() => Boolean(api.getNfcToken?.()));
  const [nfcSessionKey, setNfcSessionKey] = useState(() => (api.getNfcToken?.() ? 1 : 0));
  const [initialToast, setInitialToast] = useState("");

  useEffect(() => {
    if (typeof api.subscribeNfcRequired !== "function") return;
    return api.subscribeNfcRequired(() => {
      setNfcSignedIn(false);
      setNfcSessionKey(0);
    });
  }, []);

  useEffect(() => {
    if (!supabase) return;
    void supabase.auth
      .getSession()
      .then(({ data }) => {
        setSession(data.session);
        setChecking(false);
      })
      .catch(() => setChecking(false));
    const { data } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next);
      setChecking(false);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const isNfcLoginRoute =
    location.pathname === "/nfc-login" ||
    location.pathname === "/admin/nfc-login";

  if (isNfcLoginRoute) {
    const challengeId = new URLSearchParams(location.search).get("c") || "";
    return (
      <div className="login-page">
        <main className="login-main nfc-approve-main">
          <NfcAuthGate approveMode challengeId={challengeId} />
        </main>
      </div>
    );
  }

  function handleNfcSignedIn(notice?: string) {
    setInitialToast(notice || "");
    setNfcSignedIn(true);
    setNfcSessionKey((k) => k + 1);
  }

  function handleSignedOut() {
    setNfcSignedIn(false);
    setNfcSessionKey(0);
    setInitialToast("");
  }

  return checking ? (
    <div className="loading full-loading">Opening the pressroom…</div>
  ) : !session && !nfcSignedIn ? (
    <Login onNfcSignedIn={handleNfcSignedIn} />
  ) : (
    <Admin
      key={session?.user.id ?? `nfc-${nfcSessionKey}`}
      session={session}
      nfcSessionKey={nfcSessionKey}
      initialToast={initialToast}
      onSignedOut={handleSignedOut}
    />
  );
}
