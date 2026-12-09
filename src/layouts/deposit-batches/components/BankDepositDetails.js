/**
 * BUG-155 (D155-6): the details printed on a bank deposit slip, shown under the slip's
 * bank / date line on the Deposit Batches screen. A slip saved before the change has none
 * of them, so nothing extra is shown for it.
 */
import PropTypes from "prop-types";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import MDBox from "components/MDBox";
import MDTypography from "components/MDTypography";

const peso = (v) =>
  `₱${Number(v ?? 0).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const BILLS = [
  ["bill_1000", 1000],
  ["bill_500", 500],
  ["bill_200", 200],
  ["bill_100", 100],
  ["bill_50", 50],
  ["bill_20", 20],
];

// [label, value] for each detail that was filled in, in the order of the bank's slip.
export function slipDetailLines(doc) {
  const d = doc || {};
  const lines = [];
  if (d.total_amount != null) lines.push(["Total deposited", peso(d.total_amount)]);
  if (d.account_name) lines.push(["Account name", d.account_name]);
  if (d.transaction_type_label) lines.push(["Transaction type", d.transaction_type_label]);
  if (d.transaction_number) lines.push(["Transaction number", d.transaction_number]);
  if (d.queue_number) lines.push(["Queue number", d.queue_number]);
  if (d.deposit_time) lines.push(["Time of deposit", d.deposit_time]);
  // An older slip keeps its reference inside the notes as "Ref#: ..."; that is not a new note.
  if (d.notes && !String(d.notes).startsWith("Ref#:") && lines.length) {
    lines.push(["Notes", d.notes]);
  }
  return lines;
}

// One row per bill count that was filled in, plus the coins; amounts are count x face value.
export function billRows(doc) {
  const bills = (doc && doc.bills) || {};
  const rows = [];
  BILLS.forEach(([key, face]) => {
    const count = bills[key];
    if (count != null) {
      rows.push({ label: `₱${face.toLocaleString()}`, count, amount: peso(count * face) });
    }
  });
  if (bills.coins_amount != null) {
    rows.push({ label: "Coins", count: null, amount: peso(bills.coins_amount) });
  }
  return rows;
}

export default function BankDepositDetails({ doc }) {
  const lines = slipDetailLines(doc);
  const rows = billRows(doc);
  if (!lines.length && !rows.length) return null;
  return (
    <MDBox mt={1} data-testid="bank-deposit-details">
      {lines.map(([label, value]) => (
        <MDBox key={label} display="flex" gap={1}>
          <MDTypography variant="caption" color="secondary" sx={{ minWidth: 140 }}>
            {label}
          </MDTypography>
          <MDTypography variant="caption">{value}</MDTypography>
        </MDBox>
      ))}
      {rows.length > 0 && (
        <Table size="small" sx={{ mt: 1, maxWidth: 420 }} aria-label="Bills and coins">
          <TableHead>
            <TableRow>
              <TableCell>Bills and coins</TableCell>
              <TableCell align="right">Count</TableCell>
              <TableCell align="right">Amount</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={r.label}>
                <TableCell>{r.label}</TableCell>
                <TableCell align="right">{r.count == null ? "" : r.count}</TableCell>
                <TableCell align="right">{r.amount}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </MDBox>
  );
}

BankDepositDetails.propTypes = {
  doc: PropTypes.shape({
    total_amount: PropTypes.string,
    account_name: PropTypes.string,
    transaction_type_label: PropTypes.string,
    transaction_number: PropTypes.string,
    queue_number: PropTypes.string,
    deposit_time: PropTypes.string,
    notes: PropTypes.string,
    bills: PropTypes.object,
  }),
};
