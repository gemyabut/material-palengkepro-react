import React from "react";
import PropTypes from "prop-types";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import MDTypography from "components/MDTypography";

const peso = (v) =>
  `₱${Number(v ?? 0).toLocaleString("en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const COLUMNS = [
  ["previous_balance", "Previous Balance"],
  ["current_due", "Current Due"],
  ["paid", "Paid"],
  ["to_be_paid_immediately", "To Be Paid Immediately"],
  ["total_balance", "Total Balance"],
];

// BUG-152/188 (D152-1, D152-2): the five columns per charge row, a TOTAL row, and the other charges' details.
function SoaStallStatement({ statement }) {
  return (
    <>
      <Table size="small" data-testid="stall-statement">
        <TableHead sx={{ display: "table-header-group" }}>
          <TableRow sx={{ "& th": { fontWeight: 700 } }}>
            <TableCell>Charge</TableCell>
            {COLUMNS.map(([key, label]) => (
              <TableCell key={key} align="right">
                {label}
              </TableCell>
            ))}
          </TableRow>
        </TableHead>
        <TableBody>
          {statement.rows.map((row) => (
            <TableRow key={row.code} data-row={row.code}>
              <TableCell>{row.label}</TableCell>
              {COLUMNS.map(([key]) => (
                <TableCell key={key} align="right">
                  {peso(row[key])}
                </TableCell>
              ))}
            </TableRow>
          ))}
          <TableRow data-row="TOTAL" sx={{ "& td": { fontWeight: 700 } }}>
            <TableCell>TOTAL</TableCell>
            {COLUMNS.map(([key]) => (
              <TableCell key={key} align="right">
                {peso(statement.totals[key])}
              </TableCell>
            ))}
          </TableRow>
        </TableBody>
      </Table>

      {statement.other_details.length > 0 && (
        <>
          <MDTypography variant="overline" color="text" display="block" mt={2}>
            Details of other charges
          </MDTypography>
          <Table size="small" data-testid="other-details">
            <TableHead sx={{ display: "table-header-group" }}>
              <TableRow sx={{ "& th": { fontWeight: 700 } }}>
                <TableCell>Month</TableCell>
                <TableCell>Description</TableCell>
                <TableCell align="right">Amount</TableCell>
                <TableCell align="right">Unpaid</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {statement.other_details.map((detail, i) => (
                // eslint-disable-next-line react/no-array-index-key
                <TableRow key={i}>
                  <TableCell>{detail.month}</TableCell>
                  <TableCell>{detail.description || "—"}</TableCell>
                  <TableCell align="right">{peso(detail.amount)}</TableCell>
                  <TableCell align="right">{peso(detail.unpaid)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </>
      )}
    </>
  );
}

SoaStallStatement.propTypes = {
  statement: PropTypes.shape({
    rows: PropTypes.arrayOf(PropTypes.object).isRequired,
    totals: PropTypes.objectOf(PropTypes.string).isRequired,
    other_details: PropTypes.arrayOf(PropTypes.object).isRequired,
  }).isRequired,
};

export default SoaStallStatement;
