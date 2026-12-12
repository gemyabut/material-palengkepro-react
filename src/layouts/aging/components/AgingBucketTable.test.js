// W-41 (BUG-215, BUG-205): the Aging table's search box and its "Past due only" header (N: tests new behaviour).
import { act } from "react-dom/test-utils";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@mui/material/styles";
import { MemoryRouter } from "react-router-dom";
import theme from "assets/theme";
import { MaterialUIControllerProvider } from "context";
import AgingBucketTable from "./AgingBucketTable";

global.IS_REACT_ACT_ENVIRONMENT = true;

const two = (n) => String(n).padStart(2, "0");
// 25 tenants: "Tenant 01".. with stalls "A-1".."A-25" (page 1 holds 20, page 2 holds 5).
const ROWS = Array.from({ length: 25 }, (_, i) => ({
  tenant_id: i + 1,
  full_name: `Tenant ${two(i + 1)}`,
  stall: `A-${i + 1}`,
  current: "100.00",
  d31_60: "0.00",
  d61_90: "0.00",
  d90_plus: "0.00",
  past_due_over_30: "0.00",
  total: "100.00",
}));

const roots = [];
function show(rows, pastDueOnly = false) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  roots.push(root);
  act(() => {
    root.render(
      <MaterialUIControllerProvider>
        <ThemeProvider theme={theme}>
          <MemoryRouter>
            <AgingBucketTable rows={rows} pastDueOnly={pastDueOnly} />
          </MemoryRouter>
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

const searchBox = () => document.querySelector("input");
const type = (value) =>
  act(() => {
    const el = searchBox();
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(el, value);
    el.dispatchEvent(new Event("input", { bubbles: true }));
  });
const names = () =>
  [...document.querySelectorAll("tbody tr")].map((r) => r.querySelector("td").textContent);

describe("AgingBucketTable search", () => {
  it("finds a tenant by part of the name, ignoring upper and lower case", () => {
    show(ROWS);
    expect(document.body.textContent).toContain("Search tenant or stall");
    type("TENANT 07");
    expect(names()).toEqual(["Tenant 07"]);
  });

  it("finds tenants by stall", () => {
    show(ROWS);
    type("a-23");
    expect(names()).toEqual(["Tenant 23"]);
  });

  it("says so when nothing matches, and keeps the box", () => {
    show(ROWS);
    type("zzz");
    expect(names()).toEqual([]);
    expect(document.body.textContent).toContain("No tenant or stall matches your search.");
    expect(searchBox().value).toBe("zzz");
  });

  it("goes back to page 1 when typing from page 2", () => {
    show(ROWS);
    act(() => document.querySelector('button[aria-label="Go to page 2"]').click());
    expect(names()[0]).toBe("Tenant 21");
    type("tenant");
    expect(names()[0]).toBe("Tenant 01");
    expect(names()).toHaveLength(20);
  });

  it("keeps today's message when there are no rows at all", () => {
    show([]);
    expect(document.body.textContent).toContain("No outstanding balances.");
    expect(searchBox()).toBeNull();
  });
});

describe("AgingBucketTable header", () => {
  it("names the first column '1–30 Days Past Due' with Past due only on, 'Current' otherwise", () => {
    show(ROWS.slice(0, 2), true);
    const head = () => [...document.querySelectorAll("thead th")].map((c) => c.textContent);
    expect(head()[2]).toBe("1–30 Days Past Due");
    act(() => roots.splice(0).forEach((r) => r.unmount()));
    document.body.innerHTML = "";
    show(ROWS.slice(0, 2), false);
    expect(head()[2]).toBe("Current");
  });
});
