import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import PropTypes from "prop-types";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Pagination from "@mui/material/Pagination";
import TextField from "@mui/material/TextField";
import MDTypography from "components/MDTypography";
import MDBox from "components/MDBox";
import { PAST_DUE_CURRENT_LABEL } from "layouts/aging/utils/agingCards";

// /finance/aging/ returns a full aggregation report (KPI cards + bar chart
// sum across ALL tenants, not just one page), so this table can't ask the
// backend for a page — it's client-side pagination over the already-loaded
// by_tenant array, mirroring the deposit-batches/index.js pattern (BUG-56).
const DEFAULT_LIMIT = 20;

const peso = (v) =>
  `₱${Number(v ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}`;

const COLS = [
  { key: "full_name",        label: "Tenant"       },
  { key: "stall",            label: "Stall"        },
  { key: "current",          label: "Current"      },
  { key: "d31_60",           label: "31–60"        },
  { key: "d61_90",           label: "61–90"        },
  { key: "d90_plus",         label: "90+"          },
  { key: "past_due_over_30", label: "Past Due >30" },
  { key: "total",            label: "Total"        },
];

const AMOUNT_KEYS = new Set(["current","d31_60","d61_90","d90_plus","past_due_over_30","total"]);

export default function AgingBucketTable({ rows, pastDueOnly }) {
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");

  // BUG-168 (D168-3): with "Past due only" on, the server already returns only tenants with something past due.
  // BUG-215: the search box filters the loaded rows by tenant name or stall; the cards, chart and summary don't follow it.
  const query = search.trim().toLowerCase();
  const displayRows = query
    ? rows.filter(
        (r) =>
          (r.full_name || "").toLowerCase().includes(query) ||
          (r.stall || "").toLowerCase().includes(query)
      )
    : rows;

  useEffect(() => { setPage(1); }, [pastDueOnly]);

  const pagedRows = displayRows.slice((page - 1) * DEFAULT_LIMIT, page * DEFAULT_LIMIT);
  const handlePageChange = (_, value) => setPage(value);
  const handleSearch = (e) => {
    setSearch(e.target.value);
    setPage(1);
  };

  if (!rows || rows.length === 0) {
    return (
      <MDBox p={2}>
        <MDTypography variant="body2" color="secondary">
          {pastDueOnly ? "No past-due balances." : "No outstanding balances."}
        </MDTypography>
      </MDBox>
    );
  }

  return (
    <MDBox>
      <MDBox px={2} pb={1}>
        <TextField
          size="small"
          label="Search tenant or stall"
          value={search}
          onChange={handleSearch}
          fullWidth
        />
      </MDBox>
      {displayRows.length === 0 && (
        <MDBox p={2}>
          <MDTypography variant="body2" color="secondary">
            No tenant or stall matches your search.
          </MDTypography>
        </MDBox>
      )}
      <TableContainer>
        <Table size="small">
          <TableHead>
            <TableRow>
              {COLS.map((c) => (
                <TableCell
                  key={c.key}
                  align={AMOUNT_KEYS.has(c.key) ? "right" : "left"}
                  sx={{ fontWeight: "bold", whiteSpace: "nowrap" }}
                >
                  {c.key === "current" && pastDueOnly ? PAST_DUE_CURRENT_LABEL : c.label}
                </TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {pagedRows.map((row) => {
              const isPastDue = Number(row.past_due_over_30 ?? 0) > 0;
              return (
                <TableRow
                  key={row.tenant_id}
                  hover
                  sx={{ cursor: "pointer" }}
                  onClick={() => navigate(`/tenant-inquiry?tenant_id=${row.tenant_id}`)}
                >
                  {COLS.map((c) => (
                    <TableCell
                      key={c.key}
                      align={AMOUNT_KEYS.has(c.key) ? "right" : "left"}
                      sx={
                        c.key === "past_due_over_30" && isPastDue
                          ? { color: "error.main", fontWeight: "bold" }
                          : {}
                      }
                    >
                      {AMOUNT_KEYS.has(c.key) ? peso(row[c.key]) : (row[c.key] || "—")}
                    </TableCell>
                  ))}
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </TableContainer>

      {displayRows.length > DEFAULT_LIMIT && (
        <MDBox mt={2} display="flex" justifyContent="center">
          <Pagination
            count={Math.ceil(displayRows.length / DEFAULT_LIMIT)}
            page={page}
            onChange={handlePageChange}
            color="primary"
          />
        </MDBox>
      )}
    </MDBox>
  );
}

AgingBucketTable.propTypes = {
  rows: PropTypes.array,
  pastDueOnly: PropTypes.bool,
};
