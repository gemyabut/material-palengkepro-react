// BUG-155 (D155-6): the slip details on Deposit Batches (N: tests the new component).
import { act } from "react-dom/test-utils";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@mui/material/styles";
import theme from "assets/theme";
import { MaterialUIControllerProvider } from "context";
import BankDepositDetails, { billRows, slipDetailLines } from "./BankDepositDetails";

global.IS_REACT_ACT_ENVIRONMENT = true;

// The shape GET /api/market-collections/remittance-batches/<id>/ gives for one slip.
const NEW_SLIP = {
  id: 7,
  deposit_date: "2026-06-02",
  bank_name: "Landbank",
  account_last4: "1234",
  account_name: "El Camino Market",
  transaction_type: "CASH_AND_CHECK",
  transaction_type_label: "Cash and check",
  transaction_number: "TXN-0001",
  queue_number: "A-17",
  deposit_time: "14:35",
  total_amount: "1500.00",
  bills: {
    bill_1000: 1,
    bill_500: 0,
    bill_200: 1,
    bill_100: 2,
    bill_50: null,
    bill_20: null,
    coins_amount: "100.00",
  },
  notes: "counted twice",
  file_url: null,
};
// A slip saved before this change: blank / null details, the reference inside the notes.
const OLD_SLIP = {
  id: 3,
  deposit_date: "2026-05-02",
  bank_name: "BPI",
  account_last4: "9876",
  account_name: "",
  transaction_type: "",
  transaction_type_label: "",
  transaction_number: "",
  queue_number: "",
  deposit_time: null,
  total_amount: null,
  bills: {
    bill_1000: null,
    bill_500: null,
    bill_200: null,
    bill_100: null,
    bill_50: null,
    bill_20: null,
    coins_amount: null,
  },
  notes: "Ref#: DEP-0001",
  file_url: null,
};

const roots = [];
function show(doc) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  roots.push(root);
  act(() => {
    root.render(
      <MaterialUIControllerProvider>
        <ThemeProvider theme={theme}>
          <BankDepositDetails doc={doc} />
        </ThemeProvider>
      </MaterialUIControllerProvider>
    );
  });
  return host;
}
afterEach(() => {
  act(() => roots.splice(0).forEach((r) => r.unmount()));
  document.body.innerHTML = "";
});

describe("BankDepositDetails", () => {
  it("shows every detail of a new slip", () => {
    const text = show(NEW_SLIP).textContent;
    [
      "Total deposited₱1,500.00",
      "Account nameEl Camino Market",
      "Transaction typeCash and check",
      "Transaction numberTXN-0001",
      "Queue numberA-17",
      "Time of deposit14:35",
      "Notescounted twice",
    ].forEach((s) => expect(text).toContain(s));
  });

  it("lists each filled count with its amount (count x face value) and the coins", () => {
    const host = show(NEW_SLIP);
    const rows = [...host.querySelectorAll("tbody tr")].map((r) =>
      [...r.querySelectorAll("td")].map((c) => c.textContent)
    );
    expect(rows).toEqual([
      ["₱1,000", "1", "₱1,000.00"],
      ["₱500", "0", "₱0.00"],
      ["₱200", "1", "₱200.00"],
      ["₱100", "2", "₱200.00"],
      ["Coins", "", "₱100.00"],
    ]);
  });

  it("leaves out the counts that were not filled in (blank is not zero)", () => {
    expect(billRows(NEW_SLIP).map((r) => r.label)).toEqual([
      "₱1,000",
      "₱500",
      "₱200",
      "₱100",
      "Coins",
    ]);
  });

  it("shows nothing extra for a slip saved before the change", () => {
    const host = show(OLD_SLIP);
    expect(host.querySelector('[data-testid="bank-deposit-details"]')).toBeNull();
    expect(host.textContent).toBe("");
    expect(slipDetailLines(OLD_SLIP)).toEqual([]);
    expect(billRows(OLD_SLIP)).toEqual([]);
  });

  it("shows no table for a slip with details but no counts", () => {
    const host = show({
      ...NEW_SLIP,
      bills: { ...OLD_SLIP.bills },
    });
    expect(host.textContent).toContain("Total deposited₱1,500.00");
    expect(host.querySelector("table")).toBeNull();
  });

  it("tolerates a missing slip or missing bills", () => {
    expect(slipDetailLines(undefined)).toEqual([]);
    expect(billRows(undefined)).toEqual([]);
    expect(billRows({})).toEqual([]);
  });

  it("does not repeat an old reference kept in notes as a new note", () => {
    const lines = slipDetailLines({ ...NEW_SLIP, notes: "Ref#: DEP-0001" });
    expect(lines.map((l) => l[0])).not.toContain("Notes");
  });
});
