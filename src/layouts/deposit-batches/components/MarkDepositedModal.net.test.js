// W-89 (MDU-088): the optional cash count of "Mark as Deposited" is compared with the net amount the deposit moves
// (net_to_deposit), not with the gross cash.
import { act, Simulate } from "react-dom/test-utils";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@mui/material/styles";
import theme from "assets/theme";
import { MaterialUIControllerProvider } from "context";
import MarkDepositedModal from "./MarkDepositedModal";

global.IS_REACT_ACT_ENVIRONMENT = true;

// Gross cash 11,500.00; an approved deduction of 2,000.00 leaves 9,500.00 to deposit.
const BATCH = {
  id: 5,
  destination_type: "BANK",
  bank_name: "BPI",
  bank_account_last4: "1234",
  totals: { cash: "11500.00" },
  total_to_bank: "11500.00",
  net_to_deposit: "9500.00",
};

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
          <MarkDepositedModal
            open
            batch={BATCH}
            onClose={() => {}}
            onConfirm={() => {}}
            submitting={false}
          />
        </ThemeProvider>
      </MaterialUIControllerProvider>
    );
  });
}
const input = (label) =>
  [...document.body.querySelectorAll("label")]
    .filter((l) => l.textContent.includes(label))
    .map((l) => document.getElementById(l.getAttribute("for")))[0];
async function count(label, value) {
  await act(async () => {
    Simulate.change(input(label), { target: { value } });
  });
}

afterEach(() => {
  roots.splice(0).forEach((root) => act(() => root.unmount()));
  document.body.innerHTML = "";
});

test("q1 a batch with net_to_deposit 9500.00 and total_to_bank 11500.00 compares the count with ₱9,500.00", async () => {
  await show();
  const toggle = document.body.querySelector('input[type="checkbox"]');
  await act(async () => {
    Simulate.change(toggle, { target: { checked: true } });
  });
  await count("₱1,000 bills", "10");
  expect(document.body.textContent).toContain("does not match actual count ₱9,500.00");
  await count("₱1,000 bills", "9");
  await count("₱500 bills", "1");
  expect(document.body.textContent).toContain("Denomination total matches actual count");
  expect(document.body.textContent).not.toContain("does not match");
});
