// W-39 (BUG-218): the IDs and "Applied to" on both payment tables (N: tests new columns).
import { act } from "react-dom/test-utils";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { ThemeProvider } from "@mui/material/styles";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import theme from "assets/theme";
import { MaterialUIControllerProvider } from "context";
import PaymentList from "./PaymentList";
import PostPaymentsRow from "layouts/eod-collection/components/PostPaymentsRow";

global.IS_REACT_ACT_ENVIRONMENT = true;

const APPLIED = [
  { invoice_number: "INV-1", charge_type: "RENT", amount_applied: "450.00" },
  { invoice_number: "INV-2", charge_type: "ELECTRICITY", amount_applied: "50.00" },
];
const PLAN = [
  {
    invoice_number: "INV-9",
    charge_type: "RENT",
    amount_applied: "100.00",
    invoice_balance_before: "900.00",
    invoice_balance_after: "800.00",
  },
];
const base = {
  stall_number: "A-1",
  payment_type: "COLLECTION",
  amount: "500.00",
  receipt_type: "OR",
  receipt_number: "7",
};
const PAYMENTS = [
  {
    ...base,
    id: 1,
    tenant_name: "Ana",
    tenant_code: "TEN-0001",
    lease_code: "LSE-0001",
    status: "POSTED",
    applied_to: APPLIED,
    invoice_preview: [],
  },
  {
    ...base,
    id: 2,
    tenant_name: "Ben",
    tenant_code: "TEN-0002",
    lease_code: null,
    status: "UNDER_REVIEW",
    applied_to: [],
    invoice_preview: PLAN,
  },
  {
    ...base,
    id: 3,
    tenant_name: null,
    tenant_code: null,
    lease_code: null,
    status: "VOID",
    applied_to: [],
    invoice_preview: PLAN,
  },
];

const roots = [];
function render(node) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  roots.push(root);
  act(() => {
    root.render(
      <MaterialUIControllerProvider>
        <ThemeProvider theme={theme}>
          <MemoryRouter>{node}</MemoryRouter>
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
const cells = (host) =>
  [...host.querySelectorAll("tbody tr")]
    .map((r) => [...r.querySelectorAll("td")].map((c) => c.textContent))
    .filter((c) => c.length > 1); // the expandable detail row of Post Payments has a single cell

describe("Cashier Intake Detail payment table", () => {
  it("has the new columns in place", () => {
    const host = render(<PaymentList payments={PAYMENTS} role="" onFlag={() => {}} />);
    const head = [...host.querySelectorAll("thead th")].map((c) => c.textContent);
    expect(head.slice(0, 3)).toEqual(["Tenant", "Tenant ID", "Lease ID"]);
    expect(head[head.indexOf("Receipt#") + 1]).toBe("Applied to");
  });

  it("shows the IDs, and a dash when one is missing", () => {
    const rows = cells(render(<PaymentList payments={PAYMENTS} role="" onFlag={() => {}} />));
    expect(rows[0].slice(1, 3)).toEqual(["TEN-0001", "LSE-0001"]);
    expect(rows[1].slice(1, 3)).toEqual(["TEN-0002", "—"]);
    expect(rows[2].slice(0, 3)).toEqual(["—", "—", "—"]);
  });

  it("POSTED shows the real applications, other statuses a Preview, VOID a dash", () => {
    const rows = cells(render(<PaymentList payments={PAYMENTS} role="" onFlag={() => {}} />));
    expect(rows[0][7]).toContain("INV-1 (RENT) ₱450.00");
    expect(rows[0][7]).toContain("INV-2 (ELECTRICITY) ₱50.00");
    expect(rows[0][7]).not.toContain("Preview");
    expect(rows[1][7]).toContain("Preview");
    expect(rows[1][7]).toContain("INV-9 (RENT) ₱100.00");
    expect(rows[2][7]).toBe("—");
  });
});

describe("Post Payments row", () => {
  const rowsOf = () =>
    render(
      <Table>
        <TableBody>
          {PAYMENTS.map((p) => (
            <PostPaymentsRow key={p.id} payment={p} role="" onFlag={() => {}} />
          ))}
        </TableBody>
      </Table>
    );

  it("has the IDs and the applications, and the expandable row spans the new column count", () => {
    const host = rowsOf();
    const rows = cells(host);
    expect(rows[0].slice(1, 4)).toEqual(["Ana", "TEN-0001", "LSE-0001"]);
    expect(rows[0][8]).toContain("INV-2 (ELECTRICITY) ₱50.00");
    expect(rows[1][8]).toContain("Preview");
    expect(rows[2][8]).toBe("—");
    expect(host.querySelector("td[colspan]").getAttribute("colspan")).toBe("11");
  });
});
