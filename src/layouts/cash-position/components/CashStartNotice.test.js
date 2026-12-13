// BUG-151 Part 2: the start-date notice and the undated-movements line (N: new behaviour).
import { act } from "react-dom/test-utils";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@mui/material/styles";
import theme from "assets/theme";
import CashStartNotice from "./CashStartNotice";

global.IS_REACT_ACT_ENVIRONMENT = true;

const roots = [];
async function show(props) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  roots.push(root);
  await act(async () => {
    root.render(
      <ThemeProvider theme={theme}>
        <CashStartNotice {...props} />
      </ThemeProvider>
    );
  });
  return host;
}

afterEach(() => {
  roots.splice(0).forEach((root) => act(() => root.unmount()));
  document.body.innerHTML = "";
});

test("a market with a start date says when the figures start", async () => {
  const host = await show({ start: "2027-01-01", undated: { count: 0, total: "0.00" } });
  expect(host.textContent).toBe("Cash figures start on 2027-01-01");
});

test("undated movements are counted and valued, and said to be left out", async () => {
  const host = await show({
    start: "2027-01-01",
    undated: { count: 2, total: "1065.00", total_in: "1000.00", total_out: "65.00" },
  });
  expect(host.textContent).toContain("Cash figures start on 2027-01-01");
  expect(host.textContent).toContain(
    "2 cash movements have no business date (₱1,000.00 in, ₱65.00 out) and are not included."
  );
});

test("a market without a start date shows nothing", async () => {
  expect((await show({})).textContent).toBe("");
  expect((await show({ start: null, undated: { count: 3, total: "5.00" } })).textContent).toBe("");
});
