// BUG-118 (D118): the bulk bar has no dead "Communicate (SMS/Email)" button; "Bulk Deactivate" is unchanged.
import { act } from "react-dom/test-utils";
import { createRoot } from "react-dom/client";
import BulkActionBar from "./BulkActionBar";

global.IS_REACT_ACT_ENVIRONMENT = true;

const COMM_LABEL = "Communicate (SMS/Email)";
const roots = [];

async function render(props) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  roots.push(root);
  await act(async () => {
    root.render(<BulkActionBar {...props} />);
  });
  return host;
}
const buttonTexts = (host) => [...host.querySelectorAll("button")].map((b) => b.textContent.trim());

afterEach(async () => {
  await act(async () => roots.splice(0).forEach((r) => r.unmount()));
  document.body.innerHTML = "";
  jest.restoreAllMocks();
});

describe.each(["market_administrator", "admin_staff", "leasing_officer", "market_manager"])(
  "%s with two tenants selected",
  (role) => {
    it("shows Bulk Deactivate and no Communicate (SMS/Email) button", async () => {
      const host = await render({
        selectedIds: [1, 2],
        user: { role },
        onBulkDeactivate: jest.fn(),
        onOpenComm: jest.fn(),
      });
      expect(buttonTexts(host)).toEqual(["Bulk Deactivate"]);
      expect(host.textContent).not.toContain(COMM_LABEL);
    });
  }
);

it("clicking Bulk Deactivate calls onBulkDeactivate once", async () => {
  const onBulkDeactivate = jest.fn();
  const onOpenComm = jest.fn();
  const host = await render({
    selectedIds: [1, 2],
    user: { role: "market_administrator" },
    onBulkDeactivate,
    onOpenComm,
  });
  const button = [...host.querySelectorAll("button")].find(
    (b) => b.textContent.trim() === "Bulk Deactivate"
  );
  await act(async () => {
    button.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
  expect(onBulkDeactivate).toHaveBeenCalledTimes(1);
  expect(onOpenComm).not.toHaveBeenCalled();
});

it("renders nothing when no tenant is selected", async () => {
  const host = await render({
    selectedIds: [],
    user: { role: "market_administrator" },
    onBulkDeactivate: jest.fn(),
    onOpenComm: jest.fn(),
  });
  expect(host.innerHTML).toBe("");
});

it("renders nothing for a role outside canBulk (cashier) with tenants selected", async () => {
  const host = await render({
    selectedIds: [1, 2],
    user: { role: "cashier" },
    onBulkDeactivate: jest.fn(),
    onOpenComm: jest.fn(),
  });
  expect(host.innerHTML).toBe("");
});

it("renders without onOpenComm and with no prop-type warning", async () => {
  const spy = jest.spyOn(console, "error").mockImplementation(() => {});
  const host = await render({
    selectedIds: [1, 2],
    user: { role: "market_administrator" },
    onBulkDeactivate: jest.fn(),
  });
  expect(buttonTexts(host)).toEqual(["Bulk Deactivate"]);
  const warnings = spy.mock.calls.map((c) => c.join(" ")).filter((m) => /Failed prop type/.test(m));
  expect(warnings).toEqual([]);
});
