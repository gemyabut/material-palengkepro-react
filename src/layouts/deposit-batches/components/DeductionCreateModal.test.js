// W-36 (BUG-216): the Add Cash Deduction form asks for a receipt or a reason, like Cash Expenses (N: new test file).
import { act } from "react-dom/test-utils";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@mui/material/styles";
import theme from "assets/theme";
import { MaterialUIControllerProvider } from "context";
import DeductionCreateModal from "./DeductionCreateModal";
import { createDeduction } from "api/deductions";

global.IS_REACT_ACT_ENVIRONMENT = true;

jest.mock("api/deductions", () => ({ createDeduction: jest.fn() }));
jest.mock("api/expenseCategories", () => ({
  listExpenseCategories: () => Promise.resolve([{ id: 4, display_name: "Fuel" }]),
}));

const REASON_LABEL = "Reason (required if no receipt)";
const NEEDED = "Either a receipt image or a reason is required.";

const roots = [];
async function show() {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  roots.push(root);
  await act(async () => {
    root.render(
      <MaterialUIControllerProvider>
        <ThemeProvider theme={theme}>
          <DeductionCreateModal
            open
            batchId={9}
            pendingCount={0}
            onClose={() => {}}
            onCreated={() => {}}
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

const field = (label) => {
  const l = [...document.querySelectorAll("label")].find((x) => x.textContent.startsWith(label));
  return document.getElementById(l.htmlFor);
};
const type = (el, value) => {
  const proto = el.tagName === "TEXTAREA" ? HTMLTextAreaElement : HTMLInputElement;
  Object.getOwnPropertyDescriptor(proto.prototype, "value").set.call(el, value);
  el.dispatchEvent(new Event("input", { bubbles: true }));
};
const submit = async () => {
  const btn = [...document.querySelectorAll("button")].find((b) => b.textContent === "Submit");
  await act(async () => btn.click());
};
async function fillAllButReason() {
  await act(async () => type(field("Amount"), "450"));
  await act(async () => type(field("Description"), "Fuel for the truck"));
  await act(async () => type(field("Recipient name"), "Station"));
  await act(async () => {
    document
      .querySelector('[role="combobox"], [role="button"][aria-haspopup="listbox"]')
      .dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
  });
  await act(async () => document.querySelector('li[role="option"]').click());
}

describe("DeductionCreateModal reason", () => {
  it("asks for a receipt or a reason, and sends nothing, when both are missing", async () => {
    await show();
    await fillAllButReason();
    await submit();
    expect(document.body.textContent).toContain(NEEDED);
    expect(createDeduction).not.toHaveBeenCalled();
  });

  it("sends the reason when there is no receipt", async () => {
    createDeduction.mockResolvedValue({});
    await show();
    await fillAllButReason();
    await act(async () => type(field(REASON_LABEL), "  Paid in cash, no receipt  "));
    await submit();
    expect(document.body.textContent).not.toContain(NEEDED);
    expect(createDeduction).toHaveBeenCalledTimes(1);
    const [batchId, fd] = createDeduction.mock.calls[0];
    expect(batchId).toBe(9);
    expect(fd.get("reason")).toBe("Paid in cash, no receipt");
    expect(fd.get("amount")).toBe("450");
  });

  it("shows a server error on reason under the field", async () => {
    createDeduction.mockRejectedValue({
      response: { data: { reason: ["The server wants a reason."] } },
    });
    await show();
    await fillAllButReason();
    await act(async () => type(field(REASON_LABEL), "x"));
    await submit();
    expect(document.body.textContent).toContain("The server wants a reason.");
  });
});
