// BUG-261 (D261-5): a day sheet held by a voided batch with deposit evidence is greyed out with its reason; it can't be
// selected and isn't in "Select all" or the total (new test file). f1 to f5 = R (p), f6 = "=" (p).
import { act } from "react-dom/test-utils";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@mui/material/styles";
import theme from "assets/theme";
import { MaterialUIControllerProvider } from "context";
import CreateBatchForm from "./CreateBatchForm";
import { getUnbatchedDCs } from "api/remittanceBatches";

global.IS_REACT_ACT_ENVIRONMENT = true;

jest.mock("api/remittanceBatches", () => ({ getUnbatchedDCs: jest.fn() }));

const REASON = "Cy on 2026-01-29 was deposited in DEP-ECM-202601-00001, now VOID (deposit record)";
const free = [
  { id: 1, date: "2026-01-31", collector_name: "Ana", total_amount: "500.00" },
  { id: 2, date: "2026-01-30", collector_name: "Ben", total_amount: "300.00" },
];
const blocked = {
  id: 3,
  date: "2026-01-29",
  collector_name: "Cy",
  total_amount: "900.00",
  blocked_reason: REASON,
};

const roots = [];
const onSubmit = jest.fn();
async function show(sheets) {
  getUnbatchedDCs.mockResolvedValue(sheets);
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  roots.push(root);
  await act(async () => {
    root.render(
      <MaterialUIControllerProvider>
        <ThemeProvider theme={theme}>
          <CreateBatchForm
            marketCode="ECM"
            destinationType="BANK"
            canOverride={false}
            onSubmit={onSubmit}
            submitting={false}
          />
        </ThemeProvider>
      </MaterialUIControllerProvider>
    );
  });
}
afterEach(() => {
  act(() => roots.splice(0).forEach((r) => r.unmount()));
  document.body.innerHTML = "";
  jest.clearAllMocks();
});

const text = () => document.body.textContent;
const boxFor = (name) =>
  [...document.querySelectorAll("label")]
    .find((l) => l.textContent.includes(name))
    .querySelector("input");
const selectAll = () => boxFor("Select all");
const click = async (el) => act(async () => el.click());
const field = (label) => {
  const l = [...document.querySelectorAll("label")].find((x) => x.textContent.startsWith(label));
  return document.getElementById(l.htmlFor);
};
const type = (el, value) => {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(el, value);
  el.dispatchEvent(new Event("input", { bubbles: true }));
};
const create = async () => {
  await act(async () => type(field("Reference"), "REF-1"));
  await act(async () => type(field("Bank name"), "BDO"));
  const btn = [...document.querySelectorAll("button")].find(
    (b) => b.textContent === "Create Batch"
  );
  await click(btn);
};

test("f1: the blocked sheet is listed, disabled, with its reason; the free ones are enabled", async () => {
  await show([...free, blocked]);
  expect(text()).toContain(REASON);
  expect(boxFor("Cy").disabled).toBe(true);
  expect(boxFor("Ana").disabled).toBe(false);
  expect(boxFor("Ben").disabled).toBe(false);
  // the reason stays readable: it and every element around it have an opacity of 1 (or none)
  const reasonEl = [...document.querySelectorAll("span, p, div")].find(
    (e) => e.textContent === REASON
  );
  expect(reasonEl).toBeTruthy();
  for (let el = reasonEl; el && el !== document.body; el = el.parentElement) {
    expect(["", "1"]).toContain(window.getComputedStyle(el).opacity);
  }
});

test("f2: Select all takes the free sheets only, the total has them only, Create Batch sends their ids", async () => {
  await show([...free, blocked]);
  await click(selectAll());
  expect(text()).toContain("2 collections selected");
  expect(text()).toContain("Total: ₱800.00");
  await create();
  expect(onSubmit).toHaveBeenCalledTimes(1);
  expect(onSubmit.mock.calls[0][0].dc_ids.sort()).toEqual([1, 2]);
});

test("f3: the header counts the free sheets; Select all is checked, not half-checked, and clears again", async () => {
  await show([...free, blocked]);
  expect(text()).toContain("(2 available)");
  await click(selectAll());
  expect(selectAll().checked).toBe(true);
  expect(selectAll().getAttribute("data-indeterminate")).toBe("false");
  await click(selectAll());
  expect(text()).not.toContain("selected");
});

test("f4: a click on the blocked sheet selects nothing", async () => {
  await show([...free, blocked]);
  await click(boxFor("Cy"));
  expect(text()).not.toContain("selected");
  expect(text()).not.toContain("Total:");
});

test("f5: only blocked sheets: nothing to select, the reason shows, Create Batch sends nothing", async () => {
  await show([blocked]);
  expect(text()).toContain("(0 available)");
  expect(text()).not.toContain("Select all");
  expect(text()).toContain(REASON);
  expect(text()).not.toContain("No unbatched collections found");
  await create();
  expect(onSubmit).not.toHaveBeenCalled();
  expect(text()).toContain("Select at least one collection.");
});

test.each([
  [
    "no blocked_reason key",
    { id: 3, date: "2026-01-29", collector_name: "Cy", total_amount: "900.00" },
  ],
  ["blocked_reason is blank", { ...blocked, blocked_reason: "" }],
])("f6: %s: every sheet can be selected, as today", async (_label, third) => {
  await show([...free, third]);
  expect(boxFor("Cy").disabled).toBe(false);
  await click(selectAll());
  expect(text()).toContain("3 collections selected");
  expect(text()).toContain("Total: ₱1,700.00");
});
