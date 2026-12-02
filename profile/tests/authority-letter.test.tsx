import fs from "node:fs";
import path from "node:path";
import { afterEach, expect, mock, test } from "bun:test";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { PDFDocument } from "pdf-lib";
import { reporterFixtures } from "./fixtures";

const templateBytes = fs.readFileSync(
  path.resolve(import.meta.dir, "../public/authority-letter-template.pdf"),
);

const activeSession = { access_token: "test-token", user: { id: "user-1" } };
let mockApplication: Record<string, unknown> | null = {
  id: "app-1",
  version: 2,
  status: "approved",
  rejection_reason: "",
};
let mockProfile: Record<string, unknown> | null = null;

mock.module("../src/member-api", () => ({
  supabase: {
    auth: {
      getSession: async () => ({ data: { session: activeSession } }),
      onAuthStateChange: () => ({
        data: { subscription: { unsubscribe() {} } },
      }),
      signInWithOAuth: async () => ({ error: null }),
      signInWithPassword: async () => ({ error: null }),
      resend: async () => ({ error: null }),
      signOut: async () => ({ error: null }),
    },
  },
  memberRequest: async (reqPath: string) => {
    if (reqPath === "/application") return mockApplication;
    if (reqPath === "/profile") return mockProfile;
    return {};
  },
}));

const { default: MemberAccount } = await import("../src/components/MemberAccount");
const {
  formatAuthorityDate,
  generateAuthorityLetterPdf,
  safeAuthorityFilename,
} = await import("../src/authority-letter-pdf");

const activeReporter = {
  ...reporterFixtures[0]!,
  issue_date: "2026-01-15",
  expiry_date: "2028-12-31",
  status: "active" as const,
};

let root: Root | undefined;
const originalFetch = globalThis.fetch;

afterEach(async () => {
  if (root) await act(async () => root!.unmount());
  root = undefined;
  document.body.innerHTML = "";
  globalThis.fetch = originalFetch;
  mockProfile = null;
  mockApplication = {
    id: "app-1",
    version: 2,
    status: "approved",
    rejection_reason: "",
  };
});

async function mountAccount() {
  if (root) {
    await act(async () => root!.unmount());
    root = undefined;
    document.body.innerHTML = "";
  }
  const div = document.createElement("div");
  document.body.append(div);
  root = createRoot(div);
  await act(async () => {
    root!.render(
      <MemoryRouter>
        <MemberAccount />
      </MemoryRouter>,
    );
  });
}

async function clickTab(label: string) {
  const btn = [...document.querySelectorAll("button")].find(
    (b) => b.textContent === label,
  );
  expect(btn).toBeTruthy();
  await act(async () => btn!.click());
}

test("MemberAccount renders E-authority letter tab right after E-card and shows preview + download for active members", async () => {
  mockProfile = {
    reporter: activeReporter,
    membership: {
      status: "active",
      issue_date: "2026-01-15",
      expiry_date: "2028-12-31",
      fee: 4000,
      renewal_fee: 1000,
      card_renewal_fee: 400,
      currency: "PKR",
    },
    profile_url: `https://profile.96newshd.com/p/${activeReporter.id}`,
  };

  await mountAccount();

  const tabs = [...document.querySelectorAll(".member-tabs button")].map(
    (b) => b.textContent,
  );
  expect(tabs).toEqual([
    "Membership",
    "E-profile",
    "E-card",
    "E-authority letter",
  ]);

  await clickTab("E-authority letter");

  const sheet = document.querySelector(".authority-sheet");
  expect(sheet).not.toBeNull();
  expect(sheet!.textContent).toContain("96-00001");
  expect(sheet!.textContent).toContain("15/01/2026");
  expect(sheet!.textContent).toContain("31/12/2028");
  expect(sheet!.querySelector(".press-card-front")).not.toBeNull();
  expect(sheet!.querySelector(".press-card-back")).not.toBeNull();
  expect(sheet!.querySelector(".authority-qr svg")).not.toBeNull();

  const downloadBtn = [...document.querySelectorAll("button")].find(
    (b) => b.textContent === "Download Authority Letter (PDF)",
  );
  expect(downloadBtn).toBeTruthy();

  // Trigger download and verify filename + template fetch
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    if (String(input).includes("authority-letter-template.pdf")) {
      return new Response(templateBytes, {
        status: 200,
        headers: { "Content-Type": "application/pdf" },
      });
    }
    return Response.json({});
  }) as typeof fetch;

  const origCreateObjectURL = URL.createObjectURL;
  const origRevokeObjectURL = URL.revokeObjectURL;
  let downloadedName = "";
  let createdBlob: Blob | null = null;
  URL.createObjectURL = ((blob: Blob) => {
    createdBlob = blob;
    return "blob:test-authority-pdf";
  }) as typeof URL.createObjectURL;
  URL.revokeObjectURL = (() => {}) as typeof URL.revokeObjectURL;
  const origAnchorClick = window.HTMLAnchorElement.prototype.click;
  window.HTMLAnchorElement.prototype.click = function () {
    downloadedName = this.download;
  };

  try {
    await act(async () => downloadBtn!.click());
    expect(downloadedName).toBe("96NewsHD-Authority-Letter-96-00001.pdf");
    expect(createdBlob).not.toBeNull();
    expect(createdBlob!.type).toBe("application/pdf");
  } finally {
    URL.createObjectURL = origCreateObjectURL;
    URL.revokeObjectURL = origRevokeObjectURL;
    window.HTMLAnchorElement.prototype.click = origAnchorClick;
  }
});

test("MemberAccount blocks E-authority letter preview and download when membership is inactive", async () => {
  globalThis.fetch = (async () =>
    Response.json({
      roles: [],
      paymentsEnabled: false,
      instructions: "",
      accounts: [],
    })) as typeof fetch;

  mockProfile = {
    reporter: activeReporter,
    membership: {
      status: "expired",
      issue_date: "2026-01-01",
      expiry_date: "2026-01-31",
      fee: 4000,
      currency: "PKR",
    },
    profile_url: `https://profile.96newshd.com/p/${activeReporter.id}`,
  };

  await mountAccount();
  await clickTab("E-authority letter");

  expect(document.querySelector(".authority-sheet")).toBeNull();
  expect(
    [...document.querySelectorAll("button")].find((b) =>
      b.textContent?.includes("Download Authority Letter"),
    ),
  ).toBeUndefined();
  expect(document.body.textContent).toContain("must be active");
  expect(document.body.textContent).toContain("Renew membership");
});

test("MemberAccount blocks E-authority letter preview and download when credential is expired or revoked", async () => {
  globalThis.fetch = (async () =>
    Response.json({
      roles: [],
      paymentsEnabled: false,
      instructions: "",
      accounts: [],
    })) as typeof fetch;

  for (const variant of [
    { ...activeReporter, expiry_date: "2024-01-01" },
    { ...activeReporter, status: "revoked" as const },
  ]) {
    mockProfile = {
      reporter: variant,
      membership: {
        status: "active",
        issue_date: "2026-01-01",
        expiry_date: "2028-12-31",
        fee: 4000,
        currency: "PKR",
      },
      profile_url: `https://profile.96newshd.com/p/${variant.id}`,
    };

    await mountAccount();
    await clickTab("E-authority letter");

    expect(document.querySelector(".authority-sheet")).toBeNull();
    expect(
      [...document.querySelectorAll("button")].find((b) =>
        b.textContent?.includes("Download Authority Letter"),
      ),
    ).toBeUndefined();
    expect(document.body.textContent).toContain("must be active");
  }
});

test("generateAuthorityLetterPdf produces valid %PDF- bytes and rejects inactive/expired credentials", async () => {
  globalThis.fetch = (async () =>
    new Response(templateBytes, {
      status: 200,
      headers: { "Content-Type": "application/pdf" },
    })) as typeof fetch;

  const pdfBytes = await generateAuthorityLetterPdf(activeReporter, "active");
  const header = new TextDecoder().decode(pdfBytes.slice(0, 5));
  expect(header).toBe("%PDF-");

  const parsed = await PDFDocument.load(pdfBytes);
  expect(parsed.getPageCount()).toBe(1);

  // Non-WinAnsi serial_number should not throw
  const unicodeBytes = await generateAuthorityLetterPdf(
    { ...activeReporter, serial_number: "۹۶-۰۰۱" },
    "active",
  );
  expect(new TextDecoder().decode(unicodeBytes.slice(0, 5))).toBe("%PDF-");

  await expect(
    generateAuthorityLetterPdf(activeReporter, "expired"),
  ).rejects.toThrow(/active/i);

  await expect(
    generateAuthorityLetterPdf(
      { ...activeReporter, expiry_date: "2024-01-01" },
      "active",
    ),
  ).rejects.toThrow(/active/i);

  await expect(
    generateAuthorityLetterPdf(
      { ...activeReporter, status: "revoked" },
      "active",
    ),
  ).rejects.toThrow(/active/i);
});

test("formatAuthorityDate and safeAuthorityFilename format consistently", () => {
  expect(formatAuthorityDate("2026-03-09")).toBe("09/03/2026");
  expect(
    safeAuthorityFilename({ id: "id-1", serial_number: "96 / 00042" }),
  ).toBe("96NewsHD-Authority-Letter-96-00042.pdf");
});
