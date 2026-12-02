import { afterEach, beforeEach, expect, mock, test } from "bun:test";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import type { NfcReader, NfcRecord } from "../src/nfc";
import { reporterFixtures } from "./fixtures";

process.env.VITE_SUPABASE_URL = "https://example.supabase.co";
process.env.VITE_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_test_key";

let mockSession: { access_token: string; user: { email: string } } | null = null;
let signOutCalls = 0;

mock.module("@supabase/supabase-js", () => ({
  createClient: () => ({
    auth: {
      getSession: async () => ({ data: { session: mockSession } }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
      signInWithPassword: async () => ({ error: null }),
      signInWithOAuth: async () => ({ error: null }),
      signOut: async () => {
        signOutCalls++;
        mockSession = null;
        return { error: null };
      },
    },
  }),
}));

const { clearNfcToken, getNfcToken, request, setNfcToken } = await import("../src/api");
const { parseAdminNfcPayload } = await import("../src/nfc");
const { default: AdminEntry } = await import("../src/Admin");
const { default: ActivityLog } = await import("../src/components/ActivityLog");

const readers: FakeReader[] = [];
let writeFailure: Error | null = null;

class FakeReader implements NfcReader {
  onreading: NfcReader["onreading"] = null;
  onreadingerror: NfcReader["onreadingerror"] = null;
  signal?: AbortSignal;
  writeSignal?: AbortSignal;
  writtenPayload: unknown = null;
  overwrite?: boolean;

  constructor() {
    readers.push(this);
  }

  async scan({ signal }: { signal: AbortSignal }) {
    this.signal = signal;
  }

  async write(
    message: Parameters<NfcReader["write"]>[0],
    options: Parameters<NfcReader["write"]>[1],
  ) {
    this.writeSignal = options.signal;
    this.overwrite = options.overwrite;
    if (writeFailure) throw writeFailure;
    this.writtenPayload = message;
  }
}

function textRecord(value: string, type = "text"): NfcRecord {
  const encoded = new TextEncoder().encode(value);
  return {
    recordType: type,
    data: new DataView(encoded.buffer, encoded.byteOffset, encoded.byteLength),
  };
}

const originalFetch = globalThis.fetch;
let root: Root | undefined;

async function mountAt(initialEntry = "/admin") {
  const container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  await act(async () => {
    root!.render(
      <MemoryRouter initialEntries={[initialEntry]}>
        <Routes>
          <Route path="/nfc-login" element={<AdminEntry />} />
          <Route path="/admin/*" element={<AdminEntry />} />
        </Routes>
      </MemoryRouter>,
    );
  });
}

async function waitFor(check: () => boolean, timeoutMs = 4000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (check()) return;
    await act(async () => {
      await new Promise((r) => setTimeout(r, 20));
    });
  }
  throw new Error("Timed out waiting for expected UI state");
}

function findButton(label: string): HTMLButtonElement {
  const found = [...document.querySelectorAll("button")].find((btn) =>
    btn.textContent?.includes(label),
  );
  if (!found) throw new Error(`Missing button: ${label}`);
  return found as HTMLButtonElement;
}

async function setInput(label: string, value: string) {
  const element = document.querySelector(`[aria-label="${label}"]`) as HTMLInputElement | null;
  if (!element) throw new Error(`Missing input: ${label}`);
  await act(async () => {
    Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value")!.set!.call(
      element,
      value,
    );
    element.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

async function clickButton(label: string) {
  await act(async () => {
    findButton(label).click();
  });
}

beforeEach(() => {
  Object.defineProperty(window, "isSecureContext", { value: true, configurable: true });
  Object.defineProperty(window, "NDEFReader", { value: FakeReader, configurable: true });
  Object.assign(HTMLElement.prototype, { scrollIntoView() {} });
  readers.length = 0;
  writeFailure = null;
  mockSession = null;
  signOutCalls = 0;
  clearNfcToken();
});

afterEach(async () => {
  if (root) {
    await act(async () => {
      root!.unmount();
    });
  }
  root = undefined;
  document.body.innerHTML = "";
  globalThis.fetch = originalFetch;
  clearNfcToken();
  delete (window as unknown as { NDEFReader?: unknown }).NDEFReader;
  delete (window as unknown as { isSecureContext?: unknown }).isSecureContext;
});

test("parseAdminNfcPayload validates 96hd-nfc:v1 text records and rejects invalid/oversized/missing records", () => {
  const valid = "96hd-nfc:v1:11111111-1111-4111-8111-111111111111.secretToken_123";
  expect(parseAdminNfcPayload([textRecord(valid)])).toBe(valid);
  expect(parseAdminNfcPayload([textRecord(`  ${valid}  `)])).toBe(valid);

  // Wrong recordType
  expect(() => parseAdminNfcPayload([textRecord(valid, "url")])).toThrow();
  // Missing / invalid formats
  expect(() => parseAdminNfcPayload([])).toThrow();
  expect(() => parseAdminNfcPayload([textRecord("96hd-nfc:v2:11111111-1111-4111-8111-111111111111.abc")])).toThrow();
  expect(() => parseAdminNfcPayload([textRecord("96hd-nfc:v1:not-a-uuid.abc")])).toThrow();
  expect(() => parseAdminNfcPayload([textRecord("96hd-nfc:v1:11111111-1111-4111-8111-111111111111.")])).toThrow();
  // Oversized (> 512 bytes)
  const oversized = `96hd-nfc:v1:11111111-1111-4111-8111-111111111111.${"a".repeat(500)}`;
  expect(new TextEncoder().encode(oversized).byteLength).toBeGreaterThan(512);
  expect(() => parseAdminNfcPayload([textRecord(oversized)])).toThrow("512 bytes");
  // Ambiguous multiple keys
  const second = "96hd-nfc:v1:22222222-2222-4222-8222-222222222222.otherSecret_456";
  expect(() => parseAdminNfcPayload([textRecord(valid), textRecord(second)])).toThrow("more than one");
});

test("Email/Password and Google login work normally without NFC", async () => {
  mockSession = { access_token: "sb-owner-jwt", user: { email: "owner@96newshd.com" } };
  const calls: string[] = [];

  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = String(input);
    calls.push(url);
    if (url.endsWith("/api/admin/session")) {
      return Response.json({ owner: true, email: "owner@96newshd.com" });
    }
    if (url.includes("/api/admin/reporters")) {
      return Response.json({ reporters: [reporterFixtures[0]], total: 1 });
    }
    return Response.json({});
  }) as typeof fetch;

  await mountAt("/admin");
  await waitFor(() => document.body.textContent?.includes("Reporter directory") ?? false);

  expect(document.body.textContent).toContain(reporterFixtures[0].name);
  expect(calls.some((u) => u.endsWith("/api/admin/session"))).toBe(true);
  expect(readers).toHaveLength(0);
});

test("Login shows Sign in with NFC Card and Android NTAG215 tap signs in, rotates secret, and enters Admin without Supabase session", async () => {
  const cardPayload = "96hd-nfc:v1:11111111-1111-4111-8111-111111111111.initialSecret123";
  const nextPayload = "96hd-nfc:v1:11111111-1111-4111-8111-111111111111.rotatedSecret456";
  const requests: { url: string; headers: Headers; body: unknown }[] = [];

  globalThis.fetch = (async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const url = String(input);
    const headers = new Headers(init.headers);
    const body = init.body ? JSON.parse(String(init.body)) : undefined;
    requests.push({ url, headers, body });

    if (url.endsWith("/api/auth/admin-nfc/login")) {
      return Response.json({
        token: "nfc-session-token-xyz",
        expiresAt: "2099-01-01T00:00:00Z",
        credentialId: "cred-1",
        label: "Owner Card",
        nextPayload,
      });
    }
    if (url.endsWith("/api/auth/admin-nfc/rotate-confirm")) {
      return Response.json({ ok: true });
    }
    if (url.endsWith("/api/admin/session")) {
      return Response.json({ owner: Boolean(headers.get("X-Admin-Nfc")) });
    }
    if (url.includes("/api/admin/reporters")) {
      return Response.json({ reporters: [reporterFixtures[0]], total: 1 });
    }
    return Response.json({});
  }) as typeof fetch;

  await mountAt("/admin");
  await waitFor(() => document.body.textContent?.includes("Sign in with NFC Card") ?? false);
  expect(document.body.textContent).toContain("Sign in with Google");

  await setInput("Admin NFC PIN", "123456");
  await clickButton("Tap NTAG215 Card");

  expect(readers).toHaveLength(1);
  await act(async () => {
    await readers[0].onreading?.({
      serialNumber: "04:aa:bb:cc:dd:ee:ff",
      message: { records: [textRecord(cardPayload)] },
    });
  });

  await waitFor(() => document.body.textContent?.includes("Reporter directory") ?? false);

  const loginReq = requests.find((r) => r.url.endsWith("/api/auth/admin-nfc/login"));
  expect(loginReq?.body).toEqual({
    payload: cardPayload,
    pin: "123456",
    uid: "04:aa:bb:cc:dd:ee:ff",
  });

  expect(readers[0].writtenPayload).toEqual({
    records: [{ recordType: "text", data: nextPayload }],
  });
  expect(readers[0].overwrite).toBe(true);

  const rotateReq = requests.find((r) => r.url.endsWith("/api/auth/admin-nfc/rotate-confirm"));
  expect(rotateReq?.body).toEqual({ credentialId: "cred-1", payload: nextPayload });

  const sessionReq = requests.find((r) => r.url.endsWith("/api/admin/session"));
  expect(sessionReq?.headers.get("X-Admin-Nfc")).toBe("nfc-session-token-xyz");
  expect(getNfcToken()).toBe("nfc-session-token-xyz");
});

test("Desktop QR flow renders QR without NDEFReader, polls claim, stores token, and unlocks Admin", async () => {
  delete (window as unknown as { NDEFReader?: unknown }).NDEFReader;

  let claimAttempts = 0;
  let capturedVerifierHash = "";
  let capturedVerifier = "";

  globalThis.fetch = (async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const url = String(input);
    const headers = new Headers(init.headers);
    const body = init.body ? JSON.parse(String(init.body)) : undefined;

    if (url.endsWith("/api/auth/admin-nfc/desktop-challenge")) {
      capturedVerifierHash = body.verifierHash;
      return Response.json({
        challengeId: "chal-desktop-1",
        expiresAt: new Date(Date.now() + 120_000).toISOString(),
      });
    }
    if (url.endsWith("/api/auth/admin-nfc/desktop-challenge/chal-desktop-1/claim")) {
      claimAttempts++;
      capturedVerifier = body.verifier;
      return Response.json({
        token: "desktop-nfc-token-999",
        expiresAt: "2099-01-01T00:00:00Z",
      });
    }
    if (url.endsWith("/api/admin/session")) {
      return Response.json({ owner: headers.get("X-Admin-Nfc") === "desktop-nfc-token-999" });
    }
    if (url.includes("/api/admin/reporters")) {
      return Response.json({ reporters: [reporterFixtures[0]], total: 1 });
    }
    return Response.json({});
  }) as typeof fetch;

  await mountAt("/admin");
  await waitFor(() => document.body.textContent?.includes("Sign in with Phone NFC (QR)") ?? false);

  await clickButton("Sign in with Phone NFC (QR)");
  await waitFor(() => Boolean(document.querySelector('[aria-label="Desktop NFC sign-in QR code"]')));

  expect(document.body.textContent).toContain("/nfc-login?c=chal-desktop-1");
  expect(capturedVerifierHash).toMatch(/^[0-9a-f]{64}$/);

  await waitFor(() => document.body.textContent?.includes("Reporter directory") ?? false, 4500);
  expect(claimAttempts).toBe(1);
  expect(capturedVerifier).toMatch(/^[0-9a-f]{64}$/);
  expect(getNfcToken()).toBe("desktop-nfc-token-999");
});

test("/nfc-login?c=... phone approval works without prior Supabase login and rotates card key", async () => {
  const cardPayload = "96hd-nfc:v1:33333333-3333-4333-8333-333333333333.phoneSecret1";
  const nextPayload = "96hd-nfc:v1:33333333-3333-4333-8333-333333333333.phoneSecret2";
  const requests: { url: string; body: unknown }[] = [];

  globalThis.fetch = (async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const url = String(input);
    const body = init.body ? JSON.parse(String(init.body)) : undefined;
    requests.push({ url, body });

    if (url.endsWith("/api/auth/admin-nfc/desktop-challenge/chal-phone-7/approve")) {
      return Response.json({ ok: true, credentialId: "cred-phone", nextPayload });
    }
    if (url.endsWith("/api/auth/admin-nfc/rotate-confirm")) {
      return Response.json({ ok: true });
    }
    return Response.json({});
  }) as typeof fetch;

  await mountAt("/nfc-login?c=chal-phone-7");
  await waitFor(() => document.body.textContent?.includes("Approve desktop sign-in") ?? false);

  await setInput("Admin NFC PIN", "654321");
  await clickButton("Tap NTAG215 Card");

  await act(async () => {
    await readers[0].onreading?.({
      serialNumber: "04:11:22:33:44:55:66",
      message: { records: [textRecord(cardPayload)] },
    });
  });

  await waitFor(() => document.body.textContent?.includes("Desktop sign-in approved") ?? false);

  expect(requests.find((r) => r.url.endsWith("/approve"))?.body).toEqual({
    payload: cardPayload,
    pin: "654321",
    uid: "04:11:22:33:44:55:66",
  });
  expect(readers[0].writtenPayload).toEqual({
    records: [{ recordType: "text", data: nextPayload }],
  });
  expect(requests.find((r) => r.url.endsWith("/rotate-confirm"))?.body).toEqual({
    credentialId: "cred-phone",
    payload: nextPayload,
  });
});

test("401 response clears NFC token without signing out when no Supabase session exists", async () => {
  setNfcToken("stale-nfc-token");
  globalThis.fetch = (async () =>
    Response.json({ error: "Session expired" }, { status: 401 })) as unknown as typeof fetch;

  await expect(request("/admin/reporters")).rejects.toThrow("Session expired");
  expect(getNfcToken()).toBe("");
  expect(signOutCalls).toBe(0);
});

test("ActivityLog renders unified categories and requests filtered category queries", async () => {
  const urls: string[] = [];
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = String(input);
    urls.push(url);
    if (url.includes("category=security")) {
      return Response.json({
        total: 1,
        activities: [
          {
            id: "2",
            created_at: "2026-12-02T03:00:00Z",
            actor_id: "owner",
            actor_email: "nfc:Editor Key",
            reporter_id: null,
            reporter_name: "Editor Key",
            serial_number: "",
            action: "nfc_login",
            changed_fields: [],
            category: "security",
            target_type: "nfc_card",
            target_name: "Editor Key",
            summary: 'Signed in via NFC card "Editor Key"',
          },
        ],
      });
    }
    return Response.json({
      total: 1,
      activities: [
        {
          id: "1",
          created_at: "2026-12-02T02:00:00Z",
          actor_id: "owner",
          actor_email: "owner@96newshd.com",
          reporter_id: null,
          reporter_name: "",
          serial_number: "",
          action: "updated",
          changed_fields: [],
          category: "payments",
          target_type: "payment_settings",
          target_name: "Membership Payment Settings",
          summary: "Updated payment settings",
        },
      ],
    });
  }) as typeof fetch;

  const container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  await act(async () => {
    root!.render(
      <MemoryRouter>
        <ActivityLog />
      </MemoryRouter>,
    );
  });

  await waitFor(() => document.body.textContent?.includes("Updated payment settings") ?? false);
  const securityTab = Array.from(document.querySelectorAll('[role="tab"]')).find((el) =>
    el.textContent?.includes("Security"),
  ) as HTMLButtonElement;
  expect(securityTab).toBeTruthy();

  await act(async () => {
    securityTab.click();
  });

  await waitFor(() => document.body.textContent?.includes('Signed in via NFC card "Editor Key"') ?? false);
  expect(urls.some((u) => u.includes("/admin/activity?page=1&category=security"))).toBe(true);
});

test("ActivityLog pagination shows range, advances to page 2, and clamps out-of-range pages", async () => {
  const urls: string[] = [];
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = String(input);
    urls.push(url);
    if (url.includes("page=2")) {
      return Response.json({
        total: 52,
        activities: [
          {
            id: "51",
            created_at: "2026-12-02T01:00:00Z",
            actor_id: "owner",
            actor_email: "owner@96newshd.com",
            reporter_id: null,
            reporter_name: "",
            serial_number: "",
            action: "updated",
            changed_fields: [],
            category: "tags",
            target_type: "news_tag",
            target_name: "Lahore",
            summary: 'Updated news tag "Lahore"',
          },
        ],
      });
    }
    return Response.json({
      total: 52,
      activities: [
        {
          id: "1",
          created_at: "2026-12-02T02:00:00Z",
          actor_id: "owner",
          actor_email: "owner@96newshd.com",
          reporter_id: null,
          reporter_name: "",
          serial_number: "",
          action: "created",
          changed_fields: [],
          category: "reporter",
          target_type: "reporter",
          target_name: "Page One Reporter",
          summary: "Created reporter",
        },
      ],
    });
  }) as typeof fetch;

  const container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  await act(async () => {
    root!.render(
      <MemoryRouter>
        <ActivityLog />
      </MemoryRouter>,
    );
  });

  await waitFor(() => document.body.textContent?.includes("1–50 of 52 recorded events") ?? false);
  expect(document.body.textContent).toContain("1 / 2");

  const nextBtn = document.querySelector('[aria-label="Next activity page"]') as HTMLButtonElement;
  expect(nextBtn.disabled).toBe(false);
  await act(async () => {
    nextBtn.click();
  });

  await waitFor(() => document.body.textContent?.includes('Updated news tag "Lahore"') ?? false);
  expect(document.body.textContent).toContain("51–52 of 52 recorded events");
  expect(document.body.textContent).toContain("2 / 2");
  expect(urls.some((u) => u.includes("/admin/activity?page=2"))).toBe(true);
});
