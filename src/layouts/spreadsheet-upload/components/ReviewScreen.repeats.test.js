// BUG-202b / D202c: the review screen shows the repeated Monthly Invoice rows and the "_file" line (class "=":
// the screen already lists errors; no production file changes).
// The fixture is the review endpoint's Monthly Invoice sheet for a repeated-rows workbook, copied verbatim from
// $RUNS/BUG-202/d202c_review_sheet.json (written by item 1's probe).
import { act } from "react-dom/test-utils";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@mui/material/styles";
import theme from "assets/theme";
import { MaterialUIControllerProvider } from "context";
import ReviewScreen from "./ReviewScreen";

global.IS_REACT_ACT_ENVIRONMENT = true;

const FILE_LINE = "Nothing in this upload will be saved until the repeated rows are fixed.";
const REPEAT_OTHER = "Row 3 repeats OTHER for B202-1 2026-12; put both charges in one row";
const REPEAT_ELECTRICITY =
  "Row 5 repeats ELECTRICITY for B202-1 2026-12; put both charges in one row";

const SHEET = JSON.parse(`{
  "domain": "monthly_invoice_upload",
  "errors": [
    {
      "field": "charge_type",
      "message": "Row 3 repeats OTHER for B202-1 2026-12; put both charges in one row",
      "row": 3
    },
    {
      "field": "_file",
      "message": "Nothing in this upload will be saved until the repeated rows are fixed.",
      "row": 3
    },
    {
      "field": "charge_type",
      "message": "Row 5 repeats ELECTRICITY for B202-1 2026-12; put both charges in one row",
      "row": 5
    }
  ],
  "rejected": 2,
  "skipped": 0,
  "total": 5,
  "total_amount": "160.00",
  "valid": 3,
  "warnings": []
}`);

const roots = [];
function show(sheet) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  roots.push(root);
  act(() => {
    root.render(
      <MaterialUIControllerProvider>
        <ThemeProvider theme={theme}>
          <ReviewScreen
            inspectResult={{ sheets: [sheet], unrecognized_sheets: [] }}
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

describe("Monthly Invoice sheet with repeated rows", () => {
  test("the Rejected rows table shows each repeat with its row number and the file line", () => {
    const host = show(SHEET);
    const rows = [...host.querySelectorAll("table tbody tr")].map((tr) =>
      [...tr.querySelectorAll("td")].map((td) => td.textContent)
    );
    expect(rows).toContainEqual(["3", "charge_type", REPEAT_OTHER]);
    expect(rows).toContainEqual(["5", "charge_type", REPEAT_ELECTRICITY]);
    expect(rows).toContainEqual(["3", "_file", FILE_LINE]);
    expect(host.textContent).toContain("Rejected rows");
    expect(host.textContent).toContain(FILE_LINE);
  });

  test("the sheet's Errors count is the response's rejected, not the number of lines listed", () => {
    const host = show(SHEET);
    const summary = host.querySelector('[data-testid="sheet-summary"]').textContent;
    expect(SHEET.rejected).toBe(2);
    expect(SHEET.errors.length).toBe(3);
    expect(summary).toContain(`Errors: ${SHEET.rejected}`);
  });
});
