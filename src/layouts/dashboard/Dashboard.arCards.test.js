// W-70 (MDU-084): three cards on the Dashboard of the Accounts Receivable role, above its welcome and links.
// Each card has its own three states, never a made-up zero: loading ("…" and "loading"), not loaded ("—" and "not loaded"),
// loaded (the figure, a real zero too). The words are written out in full; this file imports nothing from the source.
// Labels: R(p) = provisional, expected to fail on the old source by assertion; =(p) = expected to pass on both.
import { act } from "react-dom/test-utils";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@mui/material/styles";
import { MemoryRouter, useLocation } from "react-router-dom";
import theme from "assets/theme";
import { MaterialUIControllerProvider } from "context";
import Dashboard from "./index";

global.IS_REACT_ACT_ENVIRONMENT = true;

// CRA sets resetMocks: the mocks are plain functions.
// eslint-disable-next-line react/prop-types
jest.mock("examples/LayoutContainers/DashboardLayout", () => ({ children }) => (
  <div>{children}</div>
));
jest.mock("examples/Navbars/DashboardNavbar", () => () => null);
jest.mock("layouts/profile/hooks/useProfile", () => () => ({
  userProfile: { first_name: "Ana", last_name: "Cruz" },
}));
jest.mock("api/cashPosition", () => ({ getCashPosition: () => Promise.resolve(null) }));
jest.mock("api/markets", () => ({ getMarket: () => Promise.resolve({ code: "ECM" }) }));
jest.mock("layouts/tenants/api/tenantSummary", () => ({
  getTenantSummary: () => Promise.resolve({ total: 24, by_status: [], by_verification: [] }),
}));
jest.mock("routes", () => ({
  __esModule: true,
  default: [
    {
      type: "collapse",
      name: "Dashboard",
      route: "/dashboard",
      sidenavGroup: null,
      allowedRoles: ["accounts_receivable", "leasing_officer", "accounting_staff"],
    },
    {
      type: "collapse",
      name: "Tenant Inquiry",
      route: "/tenant-inquiry",
      sidenavGroup: "CRM",
      allowedRoles: ["accounts_receivable", "leasing_officer", "system_administrator"],
    },
    {
      type: "collapse",
      name: "Payments",
      route: "/payments",
      sidenavGroup: "Accounts Receivable",
      allowedRoles: ["accounts_receivable", "accounting_staff"],
    },
  ],
}));

const TITLES = ["Active leases", "Unpaid bills", "Collections this month"];
const kpis = (parts = {}) => ({
  occupancy: { active_leases: 25 },
  arrears: { total_outstanding: "938.10", debtor_count: 7 },
  collections: { total_payments: "2450.00" },
  ...parts,
});
const tokenFor = (role) => `h.${btoa(JSON.stringify({ role }))}.s`;

let roots = [];
function cleanup() {
  roots.splice(0).forEach((root) => act(() => root.unmount()));
  document.body.innerHTML = "";
}
afterEach(() => {
  cleanup();
  localStorage.clear();
});

function Where() {
  return <span data-testid="where">{useLocation().pathname}</span>;
}

// `answer` is what fetch returns: { status, body }, a rejection (Error) or "never" (no answer yet).
async function show(role, answer = { status: 200, body: { kpis: kpis() } }) {
  cleanup();
  localStorage.setItem("access_token", tokenFor(role));
  global.fetch = jest.fn(() => {
    if (answer === "never") return new Promise(() => {});
    if (answer instanceof Error) return Promise.reject(answer);
    return Promise.resolve({
      ok: answer.status < 400,
      status: answer.status,
      json: () => Promise.resolve(answer.body),
    });
  });
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  roots.push(root);
  await act(async () => {
    root.render(
      <MemoryRouter initialEntries={["/dashboard"]}>
        <MaterialUIControllerProvider>
          <ThemeProvider theme={theme}>
            <Dashboard />
            <Where />
          </ThemeProvider>
        </MaterialUIControllerProvider>
      </MemoryRouter>
    );
  });
  for (let i = 0; i < 4; i += 1) {
    // eslint-disable-next-line no-await-in-loop
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
  }
  return host;
}

const heading = (host, title) =>
  [...host.querySelectorAll("*")].find(
    (el) => el.children.length === 0 && el.textContent === title
  );

// The text of the card with this title, or null when there is no such card.
function cardText(host, title) {
  const found = heading(host, title);
  const card = found && found.closest(".MuiCard-root");
  return card ? card.textContent : null;
}

const links = (host) => [...host.querySelectorAll("button")].map((b) => b.textContent);
const hasLinks = (host) => {
  const names = links(host);
  return names.includes("Tenant Inquiry") && names.includes("Payments");
};
const notLoaded = (text) =>
  text !== null && text.includes("—") && text.includes("not loaded") && !text.includes("₱0.00");
const loading = (text) =>
  text !== null && text.includes("…") && text.includes("loading") && !text.includes("₱0.00");

describe("Accounts Receivable Dashboard: three cards (W-70)", () => {
  it("c1 A/R sees the three cards with their figures and labels, and the welcome with its links below", async () => {
    // R(p)
    const host = await show("accounts_receivable");
    const leases = cardText(host, "Active leases");
    const unpaid = cardText(host, "Unpaid bills");
    const collected = cardText(host, "Collections this month");
    expect(leases).not.toBeNull();
    expect(unpaid).not.toBeNull();
    expect(collected).not.toBeNull();
    expect(leases).toContain("25");
    expect(leases).toContain("status Active");
    expect(unpaid).toContain("₱938.10");
    expect(unpaid).toContain("Tenants: 7 · also bills not due yet");
    expect(collected).toContain("₱2,450.00");
    expect(collected).toContain("also payments not posted yet");
    expect(host.textContent).toContain("Welcome, Ana Cruz");
    expect(hasLinks(host)).toBe(true);
    // the cards stand above the welcome
    const all = host.textContent;
    expect(all.indexOf("Active leases")).toBeLessThan(all.indexOf("Welcome, Ana Cruz"));
  });

  it("c2 no answer yet: loading on all three, no ₱0.00, the links are there", async () => {
    // R(p)
    const host = await show("accounts_receivable", "never");
    const wrong = TITLES.filter((title) => !loading(cardText(host, title)));
    expect(wrong).toEqual([]);
    expect(host.textContent).not.toContain("₱0.00");
    expect(hasLinks(host)).toBe(true);
  });

  it("c3 server error 500, refused 403, network failure: not loaded on all three, the links are there", async () => {
    // R(p)
    const wrong = [];
    const cases = [
      ["server error 500", { status: 500, body: {} }],
      ["refused 403", { status: 403, body: {} }],
      ["network failure", new Error("network down")],
    ];
    for (const [name, answer] of cases) {
      // eslint-disable-next-line no-await-in-loop
      const host = await show("accounts_receivable", answer);
      const bad = TITLES.filter((title) => !notLoaded(cardText(host, title)));
      if (bad.length) wrong.push(`${name}: ${bad.join(", ")}`);
      if (host.textContent.includes("₱0.00")) wrong.push(`${name}: ₱0.00`);
      if (host.textContent.includes("do not have permission"))
        wrong.push(`${name}: permission text`);
      if (!hasLinks(host)) wrong.push(`${name}: no links`);
    }
    expect(wrong).toEqual([]);
  });

  it("c4 one figure that can't be used spoils only its own card", async () => {
    // R(p)
    const wrong = [];
    const normal = {
      "Active leases": (t) => t.includes("25") && t.includes("status Active"),
      "Unpaid bills": (t) => t.includes("₱938.10") && t.includes("Tenants: 7"),
      "Collections this month": (t) => t.includes("₱2,450.00"),
    };
    const arrears = (parts) =>
      kpis({ arrears: { total_outstanding: "938.10", debtor_count: 7, ...parts } });
    const cases = [
      ["total null", arrears({ total_outstanding: null }), "Unpaid bills"],
      ["total empty text", arrears({ total_outstanding: "" }), "Unpaid bills"],
      ["total 1,250.00", arrears({ total_outstanding: "1,250.00" }), "Unpaid bills"],
      ["tenants -1", arrears({ debtor_count: -1 }), "Unpaid bills"],
      ["tenants 2.5", arrears({ debtor_count: 2.5 }), "Unpaid bills"],
      ["tenants missing", kpis({ arrears: { total_outstanding: "938.10" } }), "Unpaid bills"],
      ["leases null", kpis({ occupancy: { active_leases: null } }), "Active leases"],
      ["collections missing", kpis({ collections: {} }), "Collections this month"],
    ];
    for (const [name, data, spoiled] of cases) {
      // eslint-disable-next-line no-await-in-loop
      const host = await show("accounts_receivable", { status: 200, body: { kpis: data } });
      TITLES.forEach((title) => {
        const text = cardText(host, title);
        const right = text !== null && (title === spoiled ? notLoaded(text) : normal[title](text));
        if (!right) wrong.push(`${name}: ${title}`);
      });
    }
    expect(wrong).toEqual([]);
  });

  it("c5 real zeros, as text and as number, are shown as zeros", async () => {
    // R(p)
    const wrong = [];
    const cases = [
      [
        "as text",
        {
          occupancy: { active_leases: 0 },
          arrears: { total_outstanding: "0.00", debtor_count: 0 },
          collections: { total_payments: "0.00" },
        },
      ],
      [
        "as number",
        {
          occupancy: { active_leases: 0 },
          arrears: { total_outstanding: 0, debtor_count: 0 },
          collections: { total_payments: 0 },
        },
      ],
    ];
    for (const [name, data] of cases) {
      // eslint-disable-next-line no-await-in-loop
      const host = await show("accounts_receivable", { status: 200, body: { kpis: data } });
      const leases = cardText(host, "Active leases");
      const unpaid = cardText(host, "Unpaid bills");
      const collected = cardText(host, "Collections this month");
      const rest = (leases || "").replace("Active leases", "").replace("status Active", "");
      if (!(leases !== null && rest.includes("0") && leases.includes("status Active"))) {
        wrong.push(`${name}: leases`);
      }
      if (
        !(
          unpaid !== null &&
          unpaid.includes("₱0.00") &&
          unpaid.includes("Tenants: 0 · also bills not due yet")
        )
      ) {
        wrong.push(`${name}: unpaid`);
      }
      if (!(collected !== null && collected.includes("₱0.00"))) wrong.push(`${name}: collections`);
      if (host.textContent.includes("not loaded")) wrong.push(`${name}: not loaded`);
    }
    expect(wrong).toEqual([]);
  });

  it("c6 a click on each card opens its screen", async () => {
    // R(p)
    const wrong = [];
    const targets = [
      ["Active leases", "/Leases"],
      ["Unpaid bills", "/aging"],
      ["Collections this month", "/reports"],
    ];
    for (const [title, path] of targets) {
      // eslint-disable-next-line no-await-in-loop
      const host = await show("accounts_receivable");
      const found = heading(host, title);
      expect(found).toBeTruthy();
      // eslint-disable-next-line no-await-in-loop
      await act(async () => {
        found.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      });
      const where = host.querySelector('[data-testid="where"]');
      expect(where).not.toBeNull();
      if (where.textContent !== path) wrong.push(`${title}: ${where.textContent}`);
    }
    expect(wrong).toEqual([]);
  });

  it("c7 other roles without a Dashboard of their own keep the welcome and their links, no card", async () => {
    // =(p)
    const wrong = [];
    for (const role of ["leasing_officer", "system_administrator", "accounting_staff"]) {
      // eslint-disable-next-line no-await-in-loop
      const host = await show(role);
      if (!host.textContent.includes("Welcome, Ana Cruz")) wrong.push(`${role}: no welcome`);
      if (links(host).length === 0) wrong.push(`${role}: no links`);
      TITLES.forEach((title) => {
        if (host.textContent.includes(title)) wrong.push(`${role}: ${title}`);
      });
    }
    expect(wrong).toEqual([]);
  });

  it("c8 exactly one request to /dashboard/admin-market/, without a market in it", async () => {
    // =(p)
    const host = await show("accounts_receivable");
    expect(host.textContent).toContain("Welcome, Ana Cruz");
    const urls = global.fetch.mock.calls.map((call) => String(call[0]));
    const mine = urls.filter((url) => url.includes("/dashboard/admin-market/"));
    expect(mine).toHaveLength(1);
    expect(mine[0]).not.toContain("market=");
  });
});
