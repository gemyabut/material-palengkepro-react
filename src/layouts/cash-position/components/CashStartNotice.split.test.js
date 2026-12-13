// D71b: the undated warning shows money in and money out separately (N: new behaviour).
import { act } from "react-dom/test-utils";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@mui/material/styles";
import theme from "assets/theme";
import CashStartNotice from "./CashStartNotice";

global.IS_REACT_ACT_ENVIRONMENT = true;

const roots = [];
async function show(undated) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  roots.push(root);
  await act(async () => {
    root.render(
      <ThemeProvider theme={theme}>
        <CashStartNotice start="2027-01-01" undated={undated} />
      </ThemeProvider>
    );
  });
  return host.textContent;
}

afterEach(() => {
  roots.splice(0).forEach((root) => act(() => root.unmount()));
  document.body.innerHTML = "";
});

test("only money in", async () => {
  expect(
    await show({ count: 1, total: "500.00", total_in: "500.00", total_out: "0.00" })
  ).toContain(
    "1 cash movements have no business date (₱500.00 in, ₱0.00 out) and are not included."
  );
});

test("only money out", async () => {
  expect(await show({ count: 1, total: "40.00", total_in: "0.00", total_out: "40.00" })).toContain(
    "1 cash movements have no business date (₱0.00 in, ₱40.00 out) and are not included."
  );
});

test("money in and out are shown apart, never added into one figure", async () => {
  const text = await show({ count: 2, total: "1000.00", total_in: "500.00", total_out: "500.00" });
  expect(text).toContain("(₱500.00 in, ₱500.00 out)");
  expect(text).not.toContain("₱1,000.00");
});
