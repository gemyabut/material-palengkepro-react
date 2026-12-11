// BUG-162 (D162-2, D9 to D11): file details and the per-sheet summary with its total amount (N: new behaviour).
import { act } from "react-dom/test-utils";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@mui/material/styles";
import theme from "assets/theme";
import { MaterialUIControllerProvider } from "context";
import ReviewScreen, { pesoText } from "./ReviewScreen";

global.IS_REACT_ACT_ENVIRONMENT = true;

const RESULT = {
  sheets: [
    {
      domain: "monthly_invoice_upload",
      total: 4,
      valid: 3,
      rejected: 1,
      skipped: 0,
      total_amount: "1234.50",
      errors: [{ row: 5, field: "amount", message: "required" }],
      warnings: [{ row: 3, field: "x", message: "w" }],
    },
    { domain: "tenant", total: 2, valid: 2, rejected: 0, skipped: 0, errors: [], warnings: [] },
  ],
  unrecognized_sheets: [],
};

const roots = [];
function show(props = {}) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  roots.push(root);
  act(() => {
    root.render(
      <MaterialUIControllerProvider>
        <ThemeProvider theme={theme}>
          <ReviewScreen
            inspectResult={RESULT}
            perSheetActions={{}}
            onActionChange={() => {}}
            onAttachmentChange={() => {}}
            market={{ code: "ECM", name: "El Camino" }}
            fileName="Invoices_Dec.xlsx"
            uploader="ana.cruz"
            checkedAt={new Date(2026, 11, 10, 9, 30)}
            {...props}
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

describe("ReviewScreen file details and totals", () => {
  test("shows the file, the upload types, the market, who and when", () => {
    const text = show().querySelector('[data-testid="file-details"]').textContent;
    expect(text).toContain("Invoices_Dec.xlsx");
    expect(text).toContain("monthly_invoice_upload, Tenant");
    expect(text).toContain("El Camino (ECM)");
    expect(text).toContain("ana.cruz");
    expect(text).toContain("2026");
  });

  test("leaves out a detail it does not have", () => {
    const text = show({ uploader: "", checkedAt: null }).querySelector(
      '[data-testid="file-details"]'
    ).textContent;
    expect(text).not.toContain("Uploaded by");
    expect(text).not.toContain("Checked on");
    expect(text).toContain("File");
  });

  test("gives each sheet its total rows, fine, warnings and errors", () => {
    const summaries = [...show().querySelectorAll('[data-testid="sheet-summary"]')].map(
      (n) => n.textContent
    );
    expect(summaries[0]).toBe("Total rows: 4 · Fine: 3 · Warnings: 1 · Errors: 1");
    expect(summaries[1]).toBe("Total rows: 2 · Fine: 2 · Warnings: 0 · Errors: 0");
  });

  test("shows the total amount for a money sheet and none for the others", () => {
    const totals = [...show().querySelectorAll('[data-testid="sheet-total"]')].map(
      (n) => n.textContent
    );
    expect(totals).toHaveLength(1);
    expect(totals[0]).toContain("₱1,234.50");
  });

  test("formats the peso text and ignores a missing value", () => {
    expect(pesoText("0")).toBe("₱0.00");
    expect(pesoText("12.5")).toBe("₱12.50");
    expect(pesoText(null)).toBe("");
    expect(pesoText("abc")).toBe("");
  });
});
