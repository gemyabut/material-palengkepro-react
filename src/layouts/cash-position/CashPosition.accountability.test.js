// W-67 (Q5 LABEL with DATE NOTE, MDU-082): Cash Position counts only collectors + safe, with its new name.
// The approved words are written out in full; this file doesn't import utils/cashAccountability.js.
// Labels: R = fails on the old source by assertion, = passes on both, (p) = provisional.
import { act } from "react-dom/test-utils";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@mui/material/styles";
import { MemoryRouter } from "react-router-dom";
import theme from "assets/theme";
import { MaterialUIControllerProvider } from "context";
import { toLocalDateString } from "utils/dates";
import CashPosition from "./index";

global.IS_REACT_ACT_ENVIRONMENT = true;

const NAME = "Recorded cash accountability: collectors + safe";
const OWN_NAME = "Recorded cash accountability: your own";
const DISCLAIMER = "From the records, not a cash count. Includes unsettled collector shortages.";
const DATE_NOTE = "Doesn't show the balance of a past day.";

let mockData;
let mockCalls;
// eslint-disable-next-line react/prop-types
jest.mock("examples/LayoutContainers/DashboardLayout", () => ({ children }) => (
  <div>{children}</div>
));
jest.mock("examples/Navbars/DashboardNavbar", () => () => null);
jest.mock("layouts/profile/hooks/useProfile", () => () => ({
  userProfile: { primary_market: 1 },
  loading: false,
}));
jest.mock("api/markets", () => ({ getMarket: () => Promise.resolve({ code: "ECM" }) }));
jest.mock("api/cashPosition", () => ({
  getCashPosition: (...args) => {
    mockCalls.push(args);
    return Promise.resolve(mockData);
  },
}));

const tokenFor = (role) => `h.${btoa(JSON.stringify({ role }))}.s`;

// collectors 400.00, safe 250.00, in transit 700.00, bank 900.00, grand_total 2250.00 -> 650.00 shown
function answer(totals = {}, over = {}) {
  return {
    market: { code: "ECM", name: "El Camino", destination_type: "BANK" },
    as_of: "2026-12-24T10:00:00Z",
    cash_screen_start: null,
    undated_movements: null,
    COLLECTOR_POCKET: [],
    OPERATOR_SAFE: [],
    BANK_PENDING: [],
    BANK: [],
    totals: {
      COLLECTOR_POCKET: "400.00",
      OPERATOR_SAFE: "250.00",
      BANK_PENDING: "700.00",
      BANK: "900.00",
      grand_total: "2250.00",
      ...totals,
    },
    ...over,
  };
}

let roots = [];
function cleanup() {
  roots.splice(0).forEach((root) => act(() => root.unmount()));
  document.body.innerHTML = "";
}

async function show(data, role = "finance_head") {
  cleanup();
  mockData = data;
  mockCalls = [];
  localStorage.setItem("access_token", tokenFor(role));
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  roots.push(root);
  await act(async () => {
    root.render(
      <MemoryRouter>
        <MaterialUIControllerProvider>
          <ThemeProvider theme={theme}>
            <CashPosition />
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

// The footer card is the last card of the page.
function footerOf(host) {
  const cards = host.querySelectorAll(".MuiCard-root");
  return cards.length ? cards[cards.length - 1].textContent : "";
}

afterEach(() => {
  cleanup();
  localStorage.clear();
});

describe("Cash Position accountability card", () => {
  it("f1 bank market: the name, the disclaimer and the sum; the old words and the grand total are gone", async () => {
    // R(p)
    const host = await show(answer());
    const footer = footerOf(host);
    expect(footer).toContain(NAME);
    expect(footer).toContain(DISCLAIMER);
    expect(footer).toContain("₱650.00");
    expect(host.textContent).not.toContain("Total cash in market");
    expect(host.textContent).not.toContain("Across");
    expect(host.textContent).not.toContain("₱2,250.00");
  });

  it("f2 LGU Treasury market: the same card and the same sum", async () => {
    // R(p)
    const data = answer(
      { LGU_TREASURY_PENDING: "700.00", LGU_TREASURY: "900.00" },
      { market: { code: "ECM", name: "El Camino", destination_type: "LGU_TREASURY" } }
    );
    const footer = footerOf(await show(data));
    expect(footer).toContain(NAME);
    expect(footer).toContain(DISCLAIMER);
    expect(footer).toContain("₱650.00");
  });

  it("f3 only the transit and the bank amount change: still the same sum", async () => {
    // R(p)
    const data = answer({ BANK_PENDING: "1700.00", BANK: "5900.00", grand_total: "8250.00" });
    const footer = footerOf(await show(data));
    expect(footer).toContain("₱650.00");
    expect(footer).not.toContain("₱8,250.00");
  });

  it("f4 the date note stands at the Date box", async () => {
    // R(p)
    const host = await show(answer());
    const box = [...host.querySelectorAll(".MuiFormControl-root")].find((f) =>
      f.querySelector('input[type="date"]')
    );
    expect(box).toBeTruthy();
    expect(box.textContent).toContain(DATE_NOTE);
  });

  it("f5 a collector sees their own cash, the collector's name and the disclaimer", async () => {
    // R(p)
    const data = answer({ COLLECTOR_POCKET: "120.00", OPERATOR_SAFE: "0.00" });
    const footer = footerOf(await show(data, "collector"));
    expect(footer).toContain(OWN_NAME);
    expect(footer).toContain(DISCLAIMER);
    expect(footer).toContain("₱120.00");
  });

  it("f6 the page asks once, for the user's own market code and today's date", async () => {
    // =(p)
    await show(answer());
    expect(mockCalls).toEqual([["ECM", toLocalDateString()]]);
  });

  it("f7 usable and unusable amounts: only the footer card is looked at", async () => {
    // R(p)
    const without = (key) => {
      const totals = answer().totals;
      delete totals[key];
      return { totals };
    };
    const dash = (footer) =>
      footer.includes("—") && !footer.includes("₱0.00") && !footer.includes("₱250.00");
    const dashSafe = (footer) =>
      footer.includes("—") && !footer.includes("₱0.00") && !footer.includes("₱400.00");
    const pocketCases = [
      ["missing", without("COLLECTOR_POCKET")],
      ["null", answer({ COLLECTOR_POCKET: null })],
      ["empty text", answer({ COLLECTOR_POCKET: "" })],
      ["only spaces", answer({ COLLECTOR_POCKET: "   " })],
      ["abc", answer({ COLLECTOR_POCKET: "abc" })],
      ["12abc", answer({ COLLECTOR_POCKET: "12abc" })],
      ["1,250.00", answer({ COLLECTOR_POCKET: "1,250.00" })],
      ["NaN text", answer({ COLLECTOR_POCKET: "NaN" })],
      ["Infinity text", answer({ COLLECTOR_POCKET: "Infinity" })],
      ["NaN number", answer({ COLLECTOR_POCKET: NaN })],
      ["true", answer({ COLLECTOR_POCKET: true })],
      ["empty list", answer({ COLLECTOR_POCKET: [] })],
    ];
    const safeCases = [
      ["safe missing", without("OPERATOR_SAFE")],
      ["safe null", answer({ OPERATOR_SAFE: null })],
      ["safe empty text", answer({ OPERATOR_SAFE: "" })],
    ];
    const usable = [
      ["real zero", answer({ COLLECTOR_POCKET: "0.00", OPERATOR_SAFE: "0.00" }), "₱0.00"],
      ["zero as number", answer({ COLLECTOR_POCKET: 0, OPERATOR_SAFE: 0 }), "₱0.00"],
      ["negative", answer({ COLLECTOR_POCKET: "-150.00" }), "₱100.00"],
    ];
    const wrong = [];
    for (const [name, data] of pocketCases) {
      // eslint-disable-next-line no-await-in-loop
      if (!dash(footerOf(await show(data)))) wrong.push(name);
    }
    for (const [name, data] of safeCases) {
      // eslint-disable-next-line no-await-in-loop
      if (!dashSafe(footerOf(await show(data)))) wrong.push(name);
    }
    // eslint-disable-next-line no-await-in-loop
    if (!dash(footerOf(await show({ ...answer(), totals: undefined })))) wrong.push("no totals");
    for (const [name, data, shown] of usable) {
      // eslint-disable-next-line no-await-in-loop
      const footer = footerOf(await show(data));
      if (!footer.includes(shown) || footer.includes("—")) wrong.push(name);
    }
    expect(wrong).toEqual([]);
  });
});
