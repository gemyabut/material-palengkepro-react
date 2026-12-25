// W-67 (Q5 LABEL with DATE NOTE, MDU-082): the Dashboard's cash cards count only collectors + safe, and say
// loading / not loaded / loaded in three different ways ([D-2] TRANSIT, [D-3] DASH).
// The approved words are written out in full; this file doesn't import utils/cashAccountability.js.
// Labels: R = fails on the old source by assertion, = passes on both, (p) = provisional.
import { act } from "react-dom/test-utils";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@mui/material/styles";
import { MemoryRouter } from "react-router-dom";
import theme from "assets/theme";
import { MaterialUIControllerProvider } from "context";
import Dashboard from "./index";

global.IS_REACT_ACT_ENVIRONMENT = true;

const NAME = "Recorded cash accountability: collectors + safe";
const DISCLAIMER = "From the records, not a cash count. Includes unsettled collector shortages.";

let mockProfile;
let mockCash;
let mockCashCalls;
// eslint-disable-next-line react/prop-types
jest.mock("examples/LayoutContainers/DashboardLayout", () => ({ children }) => (
  <div>{children}</div>
));
jest.mock("examples/Navbars/DashboardNavbar", () => () => null);
jest.mock("layouts/profile/hooks/useProfile", () => () => mockProfile);
jest.mock("api/markets", () => ({ getMarket: () => Promise.resolve({ code: "ECM" }) }));
jest.mock("api/cashPosition", () => ({
  getCashPosition: (...args) => {
    mockCashCalls.push(args);
    return mockCash();
  },
}));

const STATS = {
  kpis: {
    occupancy: { total_tenants: 4, total_stalls: 30, active_leases: 25, occupancy_pct: "83.33" },
    arrears: { total_outstanding: 0 },
    collections: { total_payments: "9000.00", by_tender: {} },
    collections_by_collector: [],
    today: { date: "2026-12-12", collections: { total_payments: "0", by_tender: {} } },
  },
  occupancy_by_section: [],
};

const tokenFor = (role) => `h.${btoa(JSON.stringify({ role }))}.s`;
const WITH_MARKET = { userProfile: { primary_market: 1 }, loading: false };

// collectors 400.00, safe 250.00, in transit 700.00, bank 900.00, grand_total 2250.00 -> 650.00 shown
function answer(totals = {}) {
  return {
    market: { code: "ECM", name: "El Camino", destination_type: "BANK" },
    totals: {
      COLLECTOR_POCKET: "400.00",
      OPERATOR_SAFE: "250.00",
      BANK_PENDING: "700.00",
      BANK: "900.00",
      grand_total: "2250.00",
      ...totals,
    },
  };
}

let roots = [];
function cleanup() {
  roots.splice(0).forEach((root) => act(() => root.unmount()));
  document.body.innerHTML = "";
}

async function show(role, cash, profile = WITH_MARKET) {
  cleanup();
  mockProfile = profile;
  mockCash = typeof cash === "function" ? cash : () => Promise.resolve(cash);
  mockCashCalls = [];
  localStorage.setItem("access_token", tokenFor(role));
  global.fetch = jest.fn(() =>
    Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(STATS) })
  );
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

// The text of the card with this title, or null when there is no such card.
function cardText(host, title) {
  const heading = [...host.querySelectorAll("*")].find(
    (el) => el.children.length === 0 && el.textContent === title
  );
  const card = heading && heading.closest(".MuiCard-root");
  return card ? card.textContent : null;
}

afterEach(() => {
  cleanup();
  localStorage.clear();
});

const ROLES = [
  "market_administrator",
  "admin_staff",
  "market_manager",
  "finance_head",
  "executive",
];

describe("Dashboard accountability card, one per role", () => {
  ROLES.forEach((role, i) => {
    it(`g${
      i + 1
    } ${role}: the name, the sum and the disclaimer; Grand Total Cash is gone`, async () => {
      // R(p)
      const host = await show(role, answer());
      const card = cardText(host, NAME);
      expect(card).not.toBeNull();
      expect(card).toContain("₱650.00");
      expect(card).toContain(DISCLAIMER);
      expect(host.textContent).not.toContain("Grand Total Cash");
    });
  });

  ["admin_staff", "executive"].forEach((role, i) => {
    it(`g${i + 6} ${role}: only transit and bank change, still the same sum`, async () => {
      // R(p)
      const data = answer({ BANK_PENDING: "1700.00", BANK: "5900.00", grand_total: "8250.00" });
      const card = cardText(await show(role, data), NAME);
      expect(card).not.toBeNull();
      expect(card).toContain("₱650.00");
    });
  });

  it("g8 [D-2] TRANSIT: the Owner's second card shows only the pending deposits", async () => {
    // R(p)
    const host = await show("executive", answer());
    const card = cardText(host, "Cash In Transit");
    expect(card).not.toBeNull();
    expect(card).toContain("₱700.00");
    expect(card).toContain("pending deposits");
    expect(card).not.toContain("pockets + pending deposits");
    expect(card).not.toContain("₱1,100.00");
  });
});

describe("Dashboard cash cards: loading, not loaded, loaded", () => {
  const notLoaded = (text) =>
    text !== null && text.includes("—") && text.includes("not loaded") && !text.includes("₱0.00");

  it("g9 not loaded (finance_head), 3 cases", async () => {
    // R(p)
    const wrong = [];
    const cases = [
      ["request fails", () => Promise.reject(new Error("down")), "both"],
      ["COLLECTOR_POCKET null", answer({ COLLECTOR_POCKET: null }), "both"],
      ["OPERATOR_SAFE null", answer({ OPERATOR_SAFE: null }), "safe"],
    ];
    for (const [name, cash, kind] of cases) {
      // eslint-disable-next-line no-await-in-loop
      const host = await show("finance_head", cash);
      const total = cardText(host, NAME);
      const pockets = cardText(host, "In Collector Pockets");
      if (kind === "both") {
        if (!notLoaded(total) || !notLoaded(pockets)) wrong.push(name);
      } else if (!notLoaded(total) || pockets === null || !pockets.includes("₱400.00")) {
        wrong.push(name);
      }
    }
    expect(wrong).toEqual([]);
  });

  it("g10 not loaded (executive), 5 cases", async () => {
    // R(p)
    const wrong = [];
    const noTotals = { market: { destination_type: "BANK" } };
    const cases = [
      ["request fails", () => Promise.reject(new Error("down")), "both"],
      ["answer is null", null, "both"],
      ["no totals", noTotals, "both"],
      ["OPERATOR_SAFE empty text", answer({ OPERATOR_SAFE: "" }), "total"],
      ["pending amount abc", answer({ BANK_PENDING: "abc" }), "second"],
    ];
    for (const [name, cash, kind] of cases) {
      // eslint-disable-next-line no-await-in-loop
      const host = await show("executive", cash);
      const total = cardText(host, NAME);
      const second = cardText(host, "Cash In Transit");
      let ok;
      if (kind === "both") ok = notLoaded(total) && notLoaded(second);
      else if (kind === "total") ok = notLoaded(total);
      else ok = notLoaded(second) && total !== null && total.includes("₱650.00");
      if (!ok) wrong.push(name);
    }
    expect(wrong).toEqual([]);
  });

  it("g11 loading (executive): the cash request hasn't answered yet", async () => {
    // R(p)
    const host = await show("executive", () => new Promise(() => {}));
    const total = cardText(host, NAME);
    const second = cardText(host, "Cash In Transit");
    [total, second].forEach((text) => {
      expect(text).not.toBeNull();
      expect(text).toContain("…");
      expect(text).toContain("loading");
      expect(text).not.toContain("₱0.00");
      expect(text).not.toContain("not loaded");
    });
  });

  it("g12 a real zero (executive), 2 cases", async () => {
    // R(p)
    const wrong = [];
    const zeros = [
      ["all amounts 0.00 as text", "0.00"],
      ["all amounts 0 as numbers", 0],
    ];
    for (const [name, zero] of zeros) {
      // eslint-disable-next-line no-await-in-loop
      const host = await show(
        "executive",
        answer({ COLLECTOR_POCKET: zero, OPERATOR_SAFE: zero, BANK_PENDING: zero, BANK: zero })
      );
      const total = cardText(host, NAME);
      const second = cardText(host, "Cash In Transit");
      const clean = (text) =>
        text !== null &&
        text.includes("₱0.00") &&
        !text.includes("loading") &&
        !text.includes("not loaded") &&
        !text.includes("—");
      if (!clean(total) || !total.includes(DISCLAIMER) || !clean(second)) wrong.push(name);
    }
    expect(wrong).toEqual([]);
  });

  it("g13 no request possible (executive): the profile has no market", async () => {
    // R(p)
    const host = await show("executive", answer(), {
      userProfile: { role: "executive" },
      loading: false,
    });
    const total = cardText(host, NAME);
    const second = cardText(host, "Cash In Transit");
    [total, second].forEach((text) => {
      expect(text).not.toBeNull();
      expect(text).toContain("not loaded");
      expect(text).not.toContain("loading");
    });
    expect(mockCashCalls).toEqual([]);
  });

  it("g14 a cashier has no cash card and the Dashboard doesn't ask for the cash position", async () => {
    // =(p)
    const host = await show("cashier", answer());
    expect(host.textContent).not.toContain("Cash In Transit");
    expect(host.textContent).not.toContain("In Collector Pockets");
    expect(host.textContent).not.toContain(NAME);
    expect(mockCashCalls).toEqual([]);
  });
});
