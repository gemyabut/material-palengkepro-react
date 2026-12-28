import React from "react";
import PropTypes from "prop-types";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Paper from "@mui/material/Paper";
import MDTypography from "components/MDTypography";
import MDBox from "components/MDBox";

// W-91 (MDU-065): when each charge was added to the bill and every change of its amount, newest first.
const NOTE =
  "Changes of an amount are recorded from this version on. For older bills you see when each charge was added.";

function BillHistory({ history = [] }) {
  return (
    <>
      {history.length > 0 && (
        <TableContainer component={Paper} variant="outlined">
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>When</TableCell>
                <TableCell>What</TableCell>
                <TableCell>By</TableCell>
                <TableCell>File</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {history.map((h, i) => (
                <TableRow key={`${h.at}-${i}`}>
                  <TableCell>{h.at ? new Date(h.at).toLocaleString() : "—"}</TableCell>
                  <TableCell>{h.text}</TableCell>
                  <TableCell>{h.by || "—"}</TableCell>
                  <TableCell>{h.source || "—"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
      <MDBox mt={1}>
        <MDTypography variant="caption" color="secondary">
          {NOTE}
        </MDTypography>
      </MDBox>
    </>
  );
}

BillHistory.propTypes = {
  history: PropTypes.arrayOf(PropTypes.object),
};

export default BillHistory;
