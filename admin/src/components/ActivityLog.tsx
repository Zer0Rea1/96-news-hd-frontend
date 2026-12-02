import { useEffect, useRef, useState } from "react";
import { ArrowClockwise, CaretLeft, CaretRight } from "@phosphor-icons/react";
import { request } from "../api";
import { ErrorMessage } from "./common";
import PhotoCleanup from "./PhotoCleanup";

const PAGE_SIZE = 50;

const CATEGORIES = [
  { id: "all", label: "All" },
  { id: "reporter", label: "Reporters" },
  { id: "news", label: "News" },
  { id: "tags", label: "Tags" },
  { id: "membership", label: "Membership" },
  { id: "payments", label: "Payments" },
  { id: "accounts", label: "Accounts" },
  { id: "photos", label: "Photos" },
  { id: "security", label: "Security" },
] as const;

type CategoryId = (typeof CATEGORIES)[number]["id"];

interface Activity {
  id: string;
  created_at: string;
  actor_id: string;
  actor_email: string;
  reporter_id: string | null;
  reporter_name: string;
  serial_number: string;
  action: string;
  changed_fields: string[] | null;
  category?: string;
  target_type?: string;
  target_id?: string;
  target_name?: string;
  summary?: string;
}

const categoryLabels = Object.fromEntries(CATEGORIES.map((c) => [c.id, c.label]));

function formatAction(action: string) {
  return action
    .replaceAll("_", " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

export default function ActivityLog() {
  const [page, setPage] = useState(1);
  const [category, setCategory] = useState<CategoryId>("all");
  const [refresh, setRefresh] = useState(0);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const panelRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    const query = category === "all" ? `/admin/activity?page=${page}` : `/admin/activity?page=${page}&category=${category}`;
    void request<{ activities: Activity[]; total: number | null }>(query, { signal: controller.signal })
      .then((data) => {
        if (controller.signal.aborted) return;
        const safeTotal = typeof data.total === "number" ? data.total : data.activities.length;
        const maxPage = Math.max(1, Math.ceil(safeTotal / PAGE_SIZE));
        if (page > maxPage) {
          setPage(maxPage);
          return;
        }
        setActivities(data.activities);
        setTotal(safeTotal);
      })
      .catch((err) => {
        if (!controller.signal.aborted) setError((err as Error).message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => {
      controller.abort();
    };
  }, [page, category, refresh]);

  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const currentPage = Math.min(page, pages);
  const start = total ? (currentPage - 1) * PAGE_SIZE + 1 : 0;
  const end = total ? Math.min(currentPage * PAGE_SIZE, total) : 0;

  function goToPage(nextPage: number) {
    const clamped = Math.max(1, Math.min(pages, nextPage));
    if (clamped === currentPage) return;
    setPage(clamped);
    panelRef.current?.scrollIntoView({ behavior: "auto", block: "start" });
  }

  return (
    <>
      <div className="page-heading">
        <div>
          <div className="section-label">ACCOUNTABILITY</div>
          <h1>Activity log</h1>
          <p>Every change across reporters, news, membership, payments, photos, accounts, and security.</p>
        </div>
        <button className="button secondary" disabled={loading} onClick={() => setRefresh((value) => value + 1)}>
          <ArrowClockwise size={17} />
          Refresh activity
        </button>
      </div>
      <section ref={panelRef} className="directory-panel activity-panel" aria-label="Admin activity log">
        <div className="activity-filters" role="tablist" aria-label="Filter activity by category">
          {CATEGORIES.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={category === item.id}
              className={`activity-filter-pill${category === item.id ? " active" : ""}`}
              onClick={() => {
                setCategory(item.id);
                setPage(1);
              }}
            >
              {item.label}
            </button>
          ))}
        </div>
        <ErrorMessage message={error} />
        {loading && !activities.length ? (
          <div className="loading" role="status">Loading activity…</div>
        ) : error ? (
          <button className="button secondary" onClick={() => setRefresh((value) => value + 1)}>Try again</button>
        ) : !activities.length ? (
          <div className="empty-state">
            <h2>No activity yet</h2>
            <p>Recorded changes for this category will appear here.</p>
          </div>
        ) : (
          <div className={`table-scroll${loading ? " is-loading" : ""}`}>
            <table>
              <thead>
                <tr>
                  <th>WHEN</th>
                  <th>ADMINISTRATOR</th>
                  <th>CATEGORY</th>
                  <th>ACTION</th>
                  <th>TARGET</th>
                  <th>DETAILS</th>
                </tr>
              </thead>
              <tbody>
                {activities.map((activity) => {
                  const cat = activity.category || "reporter";
                  const target = activity.target_name || activity.reporter_name || activity.target_id || "—";
                  const changed = (activity.changed_fields ?? []).map((f) => f.replaceAll("_", " ")).join(", ");
                  const details = activity.summary || changed || "—";
                  return (
                    <tr key={activity.id}>
                      <td>
                        <time dateTime={activity.created_at}>
                          {new Date(activity.created_at).toLocaleString("en-PK", { dateStyle: "medium", timeStyle: "short" })}
                        </time>
                      </td>
                      <td>{activity.actor_email || activity.actor_id}</td>
                      <td>
                        <span className={`activity-cat-badge cat-${cat}`}>
                          {categoryLabels[cat] || formatAction(cat)}
                        </span>
                      </td>
                      <td>{formatAction(activity.action)}</td>
                      <td>
                        <strong>{target}</strong>
                        {activity.serial_number ? (
                          <small className="activity-serial">Serial ID: {activity.serial_number}</small>
                        ) : activity.target_type && activity.target_type !== "reporter" ? (
                          <small className="activity-serial">{formatAction(activity.target_type)}</small>
                        ) : null}
                      </td>
                      <td className="activity-fields">{details}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <div className="table-footer">
          <span>
            {total ? `${start}–${end} of ${total} recorded ${total === 1 ? "event" : "events"}` : "0 recorded events"}
          </span>
          <div>
            <button
              className="icon-button"
              aria-label="Previous activity page"
              disabled={loading || currentPage === 1}
              onClick={() => goToPage(currentPage - 1)}
            >
              <CaretLeft size={16} />
            </button>
            <span>
              {currentPage} / {pages}
            </span>
            <button
              className="icon-button"
              aria-label="Next activity page"
              disabled={loading || currentPage >= pages}
              onClick={() => goToPage(currentPage + 1)}
            >
              <CaretRight size={16} />
            </button>
          </div>
        </div>
      </section>
      <PhotoCleanup />
    </>
  );
}
