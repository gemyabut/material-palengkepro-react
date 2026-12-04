// BUG-172 (Heart MDU-050): typing in the All Tenants search box must not remove and redraw the table.
// The table and its search box stay mounted while a list loads (progress shows inside the table), the box
// keeps its text and focus, one request goes out 300 ms after typing stops, and a reply to an older
// search never replaces newer results. jsdom can't measure scrolling: "the page doesn't jump" is checked
// as "the same table and rows stay in the document while loading".
import { act } from "react-dom/test-utils";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@mui/material/styles";
import { MemoryRouter } from "react-router-dom";
import theme from "assets/theme";
import { MaterialUIControllerProvider } from "context";
import MasterTenantList from "./MasterTenantList";
import OfficerTenantList from "./OfficerTenantList";

global.IS_REACT_ACT_ENVIRONMENT = true;

// CRA sets resetMocks: the API mock delegates to an object the tests fill in.
let mockApi;
let mockRole;
jest.mock("../api/tenants", () => ({
  getTenants: (...a) => mockApi.getTenants(...a),
  deactivateTenant: () => Promise.resolve({}),
  reactivateTenant: () => Promise.resolve({}),
  addTenant: () => Promise.resolve({}),
  updateTenant: () => Promise.resolve({}),
  sendBulkSMS: () => Promise.resolve({}),
  sendBulkEmail: () => Promise.resolve({}),
  exportTenantsXLSX: () => Promise.resolve({}),
}));
jest.mock("context/AuthContext", () => ({
  useAuth: () => ({ userProfile: { id: 7, role: mockRole } }),
}));
jest.mock("react-toastify", () => ({ toast: { success: () => {}, error: () => {} } }));

const tenant = (id, full_name) => ({
  id,
  tenant_id: `TEN-000${id}`,
  full_name,
  status: "ACTIVE",
  verification_status: "VERIFIED",
  outstanding_balance: 0,
  active_lease_count: 0,
});
const page = (...rows) => ({ count: rows.length, results: rows });

const roots = [];
let pending; // deferred requests made with a search term, oldest first

async function render(Page, role) {
  mockRole = role;
  pending = [];
  mockApi = {
    getTenants: jest.fn((params) => {
      if (!params.search)
        return Promise.resolve(page(tenant(1, "Ana First"), tenant(2, "Ben Second")));
      return new Promise((resolve) => pending.push({ search: params.search, resolve }));
    }),
  };
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  roots.push(root);
  await act(async () => {
    root.render(
      <MemoryRouter>
        <MaterialUIControllerProvider>
          <ThemeProvider theme={theme}>
            <Page showSnackbar={() => {}} />
          </ThemeProvider>
        </MaterialUIControllerProvider>
      </MemoryRouter>
    );
  });
  return host;
}

const box = () => document.querySelector('input[placeholder="Search tenants…"]');
const names = (host) => [...host.querySelectorAll("tbody tr")].map((r) => r.textContent);
const progress = () => document.querySelector('[role="progressbar"]');

function type(input, value) {
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
  act(() => {
    set.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}
const wait = async (ms) => {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
};
const searchCalls = () => mockApi.getTenants.mock.calls.filter(([p]) => p.search);

beforeEach(() => jest.useFakeTimers());
afterEach(async () => {
  await act(async () => {
    roots.splice(0).forEach((r) => r.unmount());
  });
  jest.useRealTimers();
  document.body.innerHTML = "";
});

describe.each([
  ["MasterTenantList", MasterTenantList, "market_administrator"],
  ["OfficerTenantList", OfficerTenantList, "leasing_officer"],
])("%s search", (_name, Page, role) => {
  it("keeps the same box, its focus and its text while the search loads and after", async () => {
    const host = await render(Page, role);
    const before = box();
    act(() => before.focus());
    type(before, "sea");
    await wait(300);
    expect(pending).toHaveLength(1); // request is in flight
    expect(box()).toBe(before);
    expect(document.activeElement).toBe(before);
    expect(box().value).toBe("sea");
    await act(async () => pending[0].resolve(page(tenant(3, "Sea Result"))));
    expect(box()).toBe(before);
    expect(document.activeElement).toBe(before);
    expect(box().value).toBe("sea");
    expect(names(host)).toEqual([expect.stringContaining("Sea Result")]);
  });

  it("sends one request 300 ms after typing stops, not one per keystroke", async () => {
    await render(Page, role);
    type(box(), "s");
    await wait(100);
    type(box(), "se");
    await wait(100);
    type(box(), "sea");
    await wait(299);
    expect(searchCalls()).toHaveLength(0);
    await wait(1);
    expect(searchCalls()).toHaveLength(1);
    expect(searchCalls()[0][0].search).toBe("sea");
  });

  it("shows a loading bar and keeps the earlier rows and table on screen while loading", async () => {
    const host = await render(Page, role);
    const table = host.querySelector("table");
    expect(progress()).toBeNull();
    type(box(), "sea");
    await wait(300);
    expect(progress()).not.toBeNull();
    expect(host.querySelector("table")).toBe(table);
    expect(names(host).join(" ")).toContain("Ana First");
    expect(names(host).join(" ")).toContain("Ben Second");
    await act(async () => pending[0].resolve(page(tenant(3, "Sea Result"))));
    expect(progress()).toBeNull();
  });

  it("a reply to an older search that arrives late does not replace the newer results", async () => {
    const host = await render(Page, role);
    type(box(), "sea");
    await wait(300);
    type(box(), "seas");
    await wait(300);
    expect(pending.map((p) => p.search)).toEqual(["sea", "seas"]);
    await act(async () => pending[1].resolve(page(tenant(5, "Seas Newer"))));
    await act(async () => pending[0].resolve(page(tenant(4, "Sea Older"))));
    expect(names(host)).toEqual([expect.stringContaining("Seas Newer")]);
    expect(progress()).toBeNull();
  });

  it("an older reply that arrives first does not clear the loading bar of the newer search", async () => {
    const host = await render(Page, role);
    type(box(), "sea");
    await wait(300);
    type(box(), "seas");
    await wait(300);
    await act(async () => pending[0].resolve(page(tenant(4, "Sea Older"))));
    expect(progress()).not.toBeNull();
    expect(names(host).join(" ")).not.toContain("Sea Older");
    await act(async () => pending[1].resolve(page(tenant(5, "Seas Newer"))));
    expect(names(host)).toEqual([expect.stringContaining("Seas Newer")]);
    expect(progress()).toBeNull();
  });
});
