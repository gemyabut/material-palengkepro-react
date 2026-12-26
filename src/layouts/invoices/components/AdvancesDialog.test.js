// W-86 (MDU-066): the "Use advances" dialog. The list writes nothing; "Use advances" waits for the tick; the confirm sends the
// list's check; a 409 shows the server's text and the new list, without the tick. The words are written out in full.
import { act } from "react-dom/test-utils";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@mui/material/styles";
import theme from "assets/theme";
import { advancesList, advancesConfirm } from "api/payments";
import AdvancesDialog from "./AdvancesDialog";

global.IS_REACT_ACT_ENVIRONMENT = true;

jest.mock("api/payments", () => ({ advancesList: jest.fn(), advancesConfirm: jest.fn() }));
// CRA sets resetMocks: a plain function, not a jest.fn
jest.mock("api/markets", () => ({
  getMarket: () => Promise.resolve({ code: "TC", name: "Test Market" }),
}));

const NOW = new Date();
const MONTH_TEXT = `${NOW.getFullYear()}-${String(NOW.getMonth() + 1).padStart(2, "0")}`;
const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
const MONTH_LABEL = `${MONTH_NAMES[NOW.getMonth()]} ${NOW.getFullYear()}`;

const row = (extra = {}) => ({
  payment_id: 7,
  payment_code: "PAY-7",
  receipt: "OR 5021",
  payment_date: "2027-01-05",
  tenant: "Ana Cruz",
  tenant_id: "TEN-1",
  stall: "A-12",
  lease_code: "LSE-1",
  advance_before: "130.00",
  invoice: "INV-1",
  bill_month: "2027-02",
  charge: "ELECTRICITY",
  unpaid_before: "2111.00",
  amount: "130.00",
  advance_after: "0.00",
  unpaid_after: "1981.00",
  ledger_note: "",
  ...extra,
});
const LIST = (check = "abc123", extra = {}) => ({
  rows: [row(extra)],
  totals: { tenants: 1, amount: "130.00" },
  check,
});

const roots = [];
async function show(props = {}) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  roots.push(root);
  const onClose = jest.fn();
  const onSuccess = jest.fn();
  await act(async () => {
    root.render(
      <ThemeProvider theme={theme}>
        <AdvancesDialog open onClose={onClose} onSuccess={onSuccess} marketId={1} {...props} />
      </ThemeProvider>
    );
  });
  return { onClose, onSuccess };
}
afterEach(() => {
  act(() => roots.splice(0).forEach((r) => r.unmount()));
  document.body.innerHTML = "";
});

const button = (name) =>
  [...document.body.querySelectorAll("button")].find((b) => b.textContent === name);
const click = async (el) => {
  expect(el).toBeTruthy();
  await act(async () => {
    el.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
};
const tick = () => document.body.querySelector('input[type="checkbox"]');
const text = () => document.body.textContent;

describe("the Use advances dialog", () => {
  it("d1 shows the list and its totals", async () => {
    advancesList.mockResolvedValue(
      LIST("abc123", { ledger_note: "The ledger shows ₱50.00 for this payment of ₱160.00." })
    );
    await show();
    await click(button("Show list"));
    expect(advancesList).toHaveBeenCalledWith({ market_code: "TC", month: MONTH_TEXT });
    const shown = text();
    ["2027-01-05", "OR 5021", "Ana Cruz", "A-12", "LSE-1", "2027-02", "ELECTRICITY"].forEach(
      (part) => expect(shown).toContain(part)
    );
    ["₱2,111.00", "₱130.00", "₱0.00"].forEach((part) => expect(shown).toContain(part));
    expect(shown).toContain("1 tenants, ₱130.00");
    expect(shown).toContain("The ledger shows ₱50.00 for this payment of ₱160.00.");
  });

  it("d2 the button waits for the tick", async () => {
    advancesList.mockResolvedValue(LIST());
    await show();
    expect(button("Use advances").disabled).toBe(true); // no list yet
    await click(button("Show list"));
    expect(button("Use advances").disabled).toBe(true); // a list, no tick
    await click(tick());
    expect(button("Use advances").disabled).toBe(false);
    await click(tick());
    expect(button("Use advances").disabled).toBe(true);
  });

  it("d3 an empty list says so", async () => {
    advancesList.mockResolvedValue({
      rows: [],
      totals: { tenants: 0, amount: "0.00" },
      check: "e",
    });
    await show();
    await click(button("Show list"));
    expect(text()).toContain(`No advance can pay a bill up to ${MONTH_LABEL}.`);
    expect(tick()).toBeNull();
    expect(button("Use advances").disabled).toBe(true);
  });

  it("d4 an error isn't shown as empty", async () => {
    advancesList.mockRejectedValue({
      response: { status: 400, data: { error: "There is a fault." } },
    });
    await show();
    await click(button("Show list"));
    expect(text()).toContain("There is a fault.");
    expect(text()).not.toContain("No advance can pay a bill");
  });

  it("d5 a 409 shows the server's text and the new list, with the tick cleared", async () => {
    advancesList
      .mockResolvedValueOnce(LIST("old"))
      .mockResolvedValueOnce(LIST("new", { amount: "100.00" }));
    advancesConfirm.mockRejectedValue({
      response: {
        status: 409,
        data: { error: "The bills or payments changed. Look at the new list first." },
      },
    });
    await show();
    await click(button("Show list"));
    await click(tick());
    await click(button("Use advances"));
    expect(text()).toContain("The bills or payments changed. Look at the new list first.");
    expect(advancesList).toHaveBeenCalledTimes(2);
    expect(text()).toContain("₱100.00");
    expect(tick().checked).toBe(false);
    expect(button("Use advances").disabled).toBe(true);
  });

  it("d6 the confirm sends the check of the list", async () => {
    advancesList.mockResolvedValue(LIST("abc123"));
    advancesConfirm.mockResolvedValue({ saved: true, totals: { tenants: 1, amount: "130.00" } });
    const { onClose, onSuccess } = await show();
    await click(button("Show list"));
    await click(tick());
    await click(button("Use advances"));
    expect(advancesConfirm).toHaveBeenCalledWith({
      market_code: "TC",
      month: MONTH_TEXT,
      check: "abc123",
    });
    expect(onSuccess).toHaveBeenCalledWith({ tenants: 1, amount: "130.00" });
    expect(onClose).toHaveBeenCalled();
  });
});
