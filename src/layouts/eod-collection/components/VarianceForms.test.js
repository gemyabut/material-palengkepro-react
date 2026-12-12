// W-39 (D218, BUG-230): both count forms: the reason list, and a variance worked out from cash only (N).
import { act } from "react-dom/test-utils";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@mui/material/styles";
import theme from "assets/theme";
import { MaterialUIControllerProvider } from "context";
import SubmitIntakeForm from "./SubmitIntakeForm";
import AcceptPaymentsForm from "./AcceptPaymentsForm";

global.IS_REACT_ACT_ENVIRONMENT = true;

const FORMS = [
  ["SubmitIntakeForm", SubmitIntakeForm, "onSubmit"],
  ["AcceptPaymentsForm", AcceptPaymentsForm, "onAccept"],
];

const roots = [];
function show(Form, prop, intake, sent) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  roots.push(root);
  const props = { intake, submitting: false, [prop]: (p) => sent.push(p) };
  act(() => {
    root.render(
      <MaterialUIControllerProvider>
        <ThemeProvider theme={theme}>
          <Form {...props} />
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

const input = (label) => {
  const l = [...document.querySelectorAll("label")].find((x) => x.textContent.startsWith(label));
  return document.getElementById(l.htmlFor);
};
const type = (el, value) =>
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(el, value);
    el.dispatchEvent(new Event("input", { bubbles: true }));
  });
const confirmDigital = () =>
  act(() =>
    [...document.querySelectorAll('input[type="checkbox"]')]
      .filter(
        (c) => c.closest("label")?.textContent.includes("verified") && !c.checked && !c.disabled
      )
      .forEach((c) => c.click())
  );
const pickReason = (label) => {
  act(() => {
    document
      .querySelector('[role="combobox"], [role="button"][aria-haspopup="listbox"]')
      .dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
  });
  act(() =>
    [...document.querySelectorAll('li[role="option"]')].find((o) => o.textContent === label).click()
  );
};
const press = (text) =>
  act(() =>
    [...document.querySelectorAll("button")].find((b) => b.textContent.includes(text)).click()
  );

const intake = (expected, eWallet = "0") => ({
  expected_amount: expected,
  total_cash: "0.00",
  total_e_wallet: eWallet,
  total_bank: "0",
  variance_reason: "",
});

describe.each(FORMS)("%s", (name, Form, prop) => {
  const submitText = name === "SubmitIntakeForm" ? "Submit Count" : "Accept";

  it("does not send a difference without a reason", () => {
    const sent = [];
    const host = show(Form, prop, intake("1000"), sent);
    type(input("Actual Cash Amount"), "700");
    confirmDigital();
    press(submitText);
    expect(sent).toEqual([]);
    expect(host.textContent).toContain("Reason is required when variance is not zero.");
  });

  it("sends the picked reason as variance_reason", () => {
    const sent = [];
    show(Form, prop, intake("1000"), sent);
    type(input("Actual Cash Amount"), "700");
    confirmDigital();
    pickReason("Cash short");
    press(submitText);
    expect(sent).toHaveLength(1);
    expect(sent[0].variance_reason).toBe("Cash short");
    expect(sent[0].actual_cash).toBe("700.00");
  });

  it("does not send 'Other' without a note", () => {
    const sent = [];
    const host = show(Form, prop, intake("1000"), sent);
    type(input("Actual Cash Amount"), "700");
    confirmDigital();
    pickReason("Other");
    press(submitText);
    expect(sent).toEqual([]);
    expect(host.textContent).toContain("Pick a reason from the list. For Other, add a note.");
  });

  it("BUG-230: cash equal to expected with e-wallet money is no difference and asks for no reason", () => {
    const host = show(Form, prop, intake("9885", "1650"), []);
    type(input("Actual Cash Amount"), "9885");
    expect(host.textContent).toContain("Cash counted");
    expect(host.textContent).toContain("Expected cash");
    expect(host.textContent).toMatch(/Variance[^]*₱0\.00/);
    expect(host.textContent).not.toContain("Variance Reason");
  });

  it("BUG-230: cash 700 against expected 1,000 with 300 e-wallet is -300 and asks for a reason", () => {
    const host = show(Form, prop, intake("1000", "300"), []);
    type(input("Actual Cash Amount"), "700");
    expect(host.textContent).toContain("-300.00");
    expect(host.textContent).toContain("(short)");
    expect(host.textContent).toContain("Variance Reason");
  });
});
