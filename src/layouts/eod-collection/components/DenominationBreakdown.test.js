// W-40 (BUG-223): the 5¢ and 1¢ coins on the denomination breakdown (N: tests new behaviour).
import { act } from "react-dom/test-utils";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@mui/material/styles";
import theme from "assets/theme";
import { MaterialUIControllerProvider } from "context";
import DenominationBreakdown, { DENOM_CONFIG } from "./DenominationBreakdown";
import { EMPTY_DENOM } from "layouts/deposit-batches/components/DenominationBreakdownOptional";

global.IS_REACT_ACT_ENVIRONMENT = true;

const roots = [];
function show(fields, actualAmount, onChange = () => {}) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  roots.push(root);
  act(() => {
    root.render(
      <MaterialUIControllerProvider>
        <ThemeProvider theme={theme}>
          <DenominationBreakdown fields={fields} onChange={onChange} actualAmount={actualAmount} />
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

const HEART = { ...EMPTY_DENOM, bill_1000: 26, coin_001: 4 };

describe("DenominationBreakdown small coins", () => {
  it("shows both coins", () => {
    show(EMPTY_DENOM, 0);
    expect(input("5¢ coin")).not.toBeNull();
    expect(input("1¢ coin")).not.toBeNull();
  });

  it("26 x P1,000 and 4 x 1 centavo match 26,000.04 and do not match 26,000.05", () => {
    let host = show(HEART, "26000.04");
    expect(host.textContent).toContain("Denomination total matches actual count");
    act(() => roots.splice(0).forEach((r) => r.unmount()));
    document.body.innerHTML = "";
    host = show(HEART, "26000.05");
    expect(host.textContent).toContain("does not match actual count");
  });

  it("sends coin_001: 4 for 4, 0 for -4 and 1 for 1.5, like the other coins", () => {
    const seen = [];
    show(EMPTY_DENOM, 0, (f) => seen.push(f));
    type(input("1¢ coin"), "4");
    type(input("1¢ coin"), "-4");
    type(input("1¢ coin"), "1.5");
    expect(seen.map((f) => f.coin_001)).toEqual([4, 0, 1]);
  });

  it("the deposit window's starting values hold every field of DENOM_CONFIG", () => {
    DENOM_CONFIG.forEach((d) => expect(EMPTY_DENOM).toHaveProperty(d.field, 0));
    expect(Object.keys(EMPTY_DENOM)).toHaveLength(DENOM_CONFIG.length);
  });
});
