// BUG-258 (D258): the review says it was checked as "Upsert", and a group B reason shows "With Upsert:" as its own label
// (new test file). f6 and f7 = R (p).
import { act } from "react-dom/test-utils";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@mui/material/styles";
import theme from "assets/theme";
import { MaterialUIControllerProvider } from "context";
import ReviewScreen from "./ReviewScreen";

global.IS_REACT_ACT_ENVIRONMENT = true;

const SHEET = {
  domain: "cashier_intake",
  total: 2,
  valid: 0,
  rejected: 2,
  skipped: 0,
  errors: [
    {
      row: 2,
      field: "_commit",
      message:
        "With Upsert: Cashier Intake of col on 2026-01-31 is POSTED: an upload can't change it.",
      save_message: "Cashier Intake of col on 2026-01-31 is POSTED: an upload can't change it.",
    },
    { row: 3, field: "_commit", message: "tenant_id T-2 does not match lease_id LSE-1." },
  ],
  warnings: [],
  rows_cut: false,
  status_counts: { Error: 2, Duplicate: 0, Warning: 0, Valid: 0 },
  rows: [
    {
      row: 2,
      status: "Error",
      reason:
        "With Upsert: Cashier Intake of col on 2026-01-31 is POSTED: an upload can't change it.",
    },
    { row: 3, status: "Error", reason: "tenant_id T-2 does not match lease_id LSE-1." },
  ],
};

const roots = [];
function show() {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  roots.push(root);
  act(() => {
    root.render(
      <MaterialUIControllerProvider>
        <ThemeProvider theme={theme}>
          <ReviewScreen
            inspectResult={{ sheets: [SHEET], unrecognized_sheets: [] }}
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

test("f6: the review screen says it was checked as Upsert, and that Valid is not a promise", () => {
  const text = show().textContent;
  expect(text).toContain('Checked as "Upsert".');
  expect(text).toContain('"Valid" means the check found no problem.');
  expect(text).toContain("Save checks every row again and can still refuse one.");
  expect(text).toContain('A reason that starts with "With Upsert:" is for that action only');
});

test("f7: the Rejected rows table: With Upsert as its own label and exactly save_message; otherwise message", () => {
  const host = show();
  const caption = [...host.querySelectorAll("span, p")].find((e) =>
    e.textContent.startsWith("Rejected rows")
  );
  const rows = [...caption.parentElement.querySelectorAll("tbody tr")];
  const withUpsert = rows[0].querySelectorAll("td")[2];
  expect(withUpsert.querySelector("strong")?.textContent).toBe("With Upsert:");
  expect(withUpsert.textContent.replace("With Upsert:", "").trim()).toBe(
    SHEET.errors[0].save_message
  );
  const plain = rows[1].querySelectorAll("td")[2];
  expect(plain.querySelector("strong")).toBeNull();
  expect(plain.textContent).toBe(SHEET.errors[1].message);
});
