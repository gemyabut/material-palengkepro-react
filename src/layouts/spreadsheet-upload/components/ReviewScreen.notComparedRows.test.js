// BUG-162 part C, W-32 C2b (D73a part 3): the rows a money sheet could not compare are listed with a reason (N).
import { act } from "react-dom/test-utils";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@mui/material/styles";
import theme from "assets/theme";
import { MaterialUIControllerProvider } from "context";
import ReviewScreen from "./ReviewScreen";

global.IS_REACT_ACT_ENVIRONMENT = true;

const sheet = (extra) => ({
  domain: "payment",
  total: 3,
  valid: 3,
  rejected: 0,
  skipped: 0,
  errors: [],
  warnings: [],
  new_rows: 1,
  update_rows: 0,
  not_compared: 2,
  changes_cut: false,
  changes: [],
  ...extra,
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

describe("rows not compared", () => {
  test("lists each row number with its reason under the Not compared note", () => {
    const host = show(
      sheet({
        not_compared_rows: [
          { row: 2, reason: "tenant named only by mobile or name" },
          { row: 5, reason: "tenant, stall or lease not found" },
        ],
        not_compared_rows_cut: false,
      })
    );
    const list = host.querySelector('[data-testid="not-compared-rows"]').textContent;
    expect(list).toContain("Row 2: tenant named only by mobile or name");
    expect(list).toContain("Row 5: tenant, stall or lease not found");
    expect(list).not.toContain("Only the first");
    expect(host.querySelector('[data-testid="not-compared"]').textContent).toContain(
      "Not compared: 2"
    );
  });

  test("says when the list is cut", () => {
    const rows = Array.from({ length: 200 }, (_, i) => ({
      row: i + 2,
      reason: "tenant named only by mobile or name",
    }));
    const host = show(
      sheet({ not_compared: 250, not_compared_rows: rows, not_compared_rows_cut: true })
    );
    expect(host.querySelector('[data-testid="not-compared-rows"]').textContent).toContain(
      "Only the first 200 rows are listed."
    );
  });

  test("shows no list when the sheet sends none", () => {
    const host = show(sheet({ not_compared: 0 }));
    expect(host.querySelector('[data-testid="not-compared-rows"]')).toBeNull();
  });
});
