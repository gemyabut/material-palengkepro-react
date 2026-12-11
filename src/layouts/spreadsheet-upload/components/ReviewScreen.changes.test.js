// BUG-162 part C (D12): the Tenant sheet's new / update counts and its old → new list (N: new behaviour).
import { act } from "react-dom/test-utils";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@mui/material/styles";
import theme from "assets/theme";
import { MaterialUIControllerProvider } from "context";
import ReviewScreen from "./ReviewScreen";

global.IS_REACT_ACT_ENVIRONMENT = true;

const TENANT_SHEET = {
  domain: "tenant",
  total: 3,
  valid: 3,
  rejected: 0,
  skipped: 0,
  errors: [],
  warnings: [],
  new_rows: 1,
  update_rows: 2,
  changes_cut: false,
  changes: [
    {
      row: 2,
      tenant: "TEN-0001 Old Name",
      changes: [
        { field: "full_name", old: "Old Name", new: "New Name" },
        { field: "address", old: "", new: "New Street" },
      ],
    },
  ],
};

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

describe("Tenant sheet changes", () => {
  test("shows how many rows are new and how many update", () => {
    const text = show(TENANT_SHEET).querySelector('[data-testid="tenant-counts"]').textContent;
    expect(text).toContain("New tenants: 1");
    expect(text).toContain("Updates to existing tenants: 2");
  });

  test("lists each changed field old to new, a blank old value as (blank)", () => {
    const table = show(TENANT_SHEET).querySelector('[data-testid="tenant-changes"]');
    const cells = [...table.querySelectorAll("tbody tr")].map((tr) =>
      [...tr.querySelectorAll("td")].map((td) => td.textContent)
    );
    expect(cells).toEqual([
      ["2", "TEN-0001 Old Name", "full_name", "Old Name → New Name"],
      ["2", "TEN-0001 Old Name", "address", "(blank) → New Street"],
    ]);
  });

  test("says when only the first changes are shown", () => {
    const host = show({ ...TENANT_SHEET, changes_cut: true });
    expect(host.querySelector('[data-testid="tenant-changes"]').textContent).toContain(
      "the first ones only"
    );
  });

  test("shows no list when no row changes anything, and no counts for another sheet type", () => {
    const quiet = show({ ...TENANT_SHEET, changes: [] });
    expect(quiet.querySelector('[data-testid="tenant-changes"]')).toBeNull();
    expect(quiet.querySelector('[data-testid="tenant-counts"]')).not.toBeNull();
    document.body.innerHTML = "";
    const other = show({
      domain: "stall",
      total: 1,
      valid: 1,
      rejected: 0,
      errors: [],
      warnings: [],
    });
    expect(other.querySelector('[data-testid="tenant-counts"]')).toBeNull();
    expect(other.querySelector('[data-testid="tenant-changes"]')).toBeNull();
  });
});
