// BUG-162 part C, second step (D12): the money sheets' new / update counts and old → new list (N: new behaviour).
import { act } from "react-dom/test-utils";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@mui/material/styles";
import theme from "assets/theme";
import { MaterialUIControllerProvider } from "context";
import ReviewScreen from "./ReviewScreen";

global.IS_REACT_ACT_ENVIRONMENT = true;

const sheet = (domain, extra) => ({
  domain,
  total: 3,
  valid: 3,
  rejected: 0,
  skipped: 0,
  errors: [],
  warnings: [],
  new_rows: 1,
  update_rows: 2,
  not_compared: 0,
  changes_cut: false,
  changes: [],
  ...extra,
});

const PAYMENT_SHEET = sheet("payment", {
  changes: [
    {
      row: 3,
      record: "PAY-0007 OR 1001",
      changes: [
        { field: "method", old: "CASH", new: "E_WALLET" },
        { field: "wallet_provider", old: "", new: "GCASH" },
      ],
    },
  ],
});

const roots = [];
function show(oneSheet) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  roots.push(root);
  act(() => {
    root.render(
      <MaterialUIControllerProvider>
        <ThemeProvider theme={theme}>
          <ReviewScreen
            inspectResult={{ sheets: [oneSheet], unrecognized_sheets: [] }}
            perSheetActions={{}}
            onActionChange={() => {}}
            onAttachmentChange={() => {}}
          />
        </ThemeProvider>
      </MaterialUIControllerProvider>
    );
  });
  return host;
}
afterEach(() => {
  roots.splice(0).forEach((r) => act(() => r.unmount()));
  document.body.innerHTML = "";
});

describe("money sheet changes", () => {
  test("a money sheet says how many rows are new and how many update", () => {
    const text = show(PAYMENT_SHEET).querySelector('[data-testid="record-counts"]').textContent;
    expect(text).toContain("New records: 1");
    expect(text).toContain("Updates to existing records: 2");
  });

  test("lists each changed field old to new under its record, a blank old value as (blank)", () => {
    const table = show(PAYMENT_SHEET).querySelector('[data-testid="record-changes"]');
    expect(table.textContent).toContain("Changes to existing records (old → new)");
    const cells = [...table.querySelectorAll("tbody tr")].map((tr) =>
      [...tr.querySelectorAll("td")].map((td) => td.textContent)
    );
    expect(cells).toEqual([
      ["3", "PAY-0007 OR 1001", "method", "CASH → E_WALLET"],
      ["3", "PAY-0007 OR 1001", "wallet_provider", "(blank) → GCASH"],
    ]);
  });

  test("says how many rows could not be compared", () => {
    const host = show({ ...PAYMENT_SHEET, not_compared: 4 });
    expect(host.querySelector('[data-testid="not-compared"]').textContent).toContain(
      "Not compared: 4"
    );
  });

  test("a sheet with no update path shows no counts and no list", () => {
    const host = show({
      domain: "opening_balance",
      total: 1,
      valid: 1,
      rejected: 0,
      skipped: 0,
      errors: [],
      warnings: [],
    });
    expect(host.querySelector('[data-testid="record-counts"]')).toBeNull();
    expect(host.querySelector('[data-testid="record-changes"]')).toBeNull();
  });

  test("the Tenant sheet keeps its own wording", () => {
    const host = show(
      sheet("tenant", {
        changes: [
          { row: 2, tenant: "TEN-0001 A", changes: [{ field: "address", old: "", new: "X" }] },
        ],
      })
    );
    expect(host.querySelector('[data-testid="tenant-counts"]').textContent).toContain(
      "New tenants: 1"
    );
    expect(host.querySelector('[data-testid="tenant-changes"]').textContent).toContain(
      "Changes to existing tenants (old → new)"
    );
  });
});
