import React, { useState, useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import { jwtDecode } from "jwt-decode";

import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Divider from "@mui/material/Divider";
import LinearProgress from "@mui/material/LinearProgress";
import MenuItem from "@mui/material/MenuItem";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Icon from "@mui/material/Icon";

import DashboardLayout from "examples/LayoutContainers/DashboardLayout";
import DashboardNavbar from "examples/Navbars/DashboardNavbar";
import MDBox from "components/MDBox";
import MDTypography from "components/MDTypography";

import { canViewSoa } from "utils/permissions";
import {
  downloadStatementFile,
  openStatementPdf,
  getTenantStalls,
  getStallStatement,
} from "api/soa";
import SoaTenantPicker from "./components/SoaTenantPicker";
import SoaTable from "./components/SoaTable";
import SoaStallStatement from "./components/SoaStallStatement";
import { toLocalDateString } from "utils/dates";
import "./soa.css";

function getRole() {
  const t = localStorage.getItem("access_token") || sessionStorage.getItem("access_token");
  try {
    return (jwtDecode(t).role || "").toLowerCase();
  } catch {
    return "";
  }
}

function getUsername() {
  const t = localStorage.getItem("access_token") || sessionStorage.getItem("access_token");
  try {
    const decoded = jwtDecode(t);
    return decoded.username || decoded.email || "Operator";
  } catch {
    return "Operator";
  }
}

// Last month (YYYY-MM) is the default: the statement is sent on the 1st and covers the month before (D153-6)
const now = new Date();
const lastMonth = toLocalDateString(new Date(now.getFullYear(), now.getMonth() - 1, 1)).slice(0, 7);

export default function SoaPage() {
  const role = getRole();
  const location = useLocation();

  const [tenant, setTenant] = useState(null); // { tenant_id, full_name }
  const [stalls, setStalls] = useState([]);
  const [stallId, setStallId] = useState("");
  const [month, setMonth] = useState(lastMonth);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [soa, setSoa] = useState(null);
  const [downloading, setDownloading] = useState(""); // "pdf", "xlsx" or "print" while a file is being made

  const canGenerate = !!tenant && !!stallId && !!month;

  // Set when the screen was opened for a tenant ("View Full SOA"): show their statement without a click
  const autoShow = useRef(false);

  // Changing the tenant, stall or month takes the shown statement off the screen
  function choose(setter, value) {
    setSoa(null);
    setter(value);
  }

  useEffect(() => {
    let current = true;
    setStalls([]);
    setStallId("");
    setError(null);
    if (tenant) {
      getTenantStalls(tenant.tenant_id)
        .then((list) => {
          if (!current) return;
          setStalls(list);
          if (list.length === 1) {
            setStallId(list[0].stall_id);
            if (autoShow.current) show(tenant.tenant_id, list[0].stall_id, lastMonth);
          }
          autoShow.current = false;
        })
        .catch((e) => {
          if (current) setError(e?.response?.data?.error || "Failed to load the tenant's stalls.");
        });
    }
    return () => {
      current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tenant]);

  async function show(tenantId, stall, statementMonth) {
    setError(null);
    setSoa(null);
    setLoading(true);
    try {
      setSoa(await getStallStatement(tenantId, stall, statementMonth));
    } catch (e) {
      setError(e?.response?.data?.error || e.message || "Failed to generate SOA.");
    } finally {
      setLoading(false);
    }
  }

  function handleGenerate() {
    return show(tenant.tenant_id, stallId, month);
  }

  // Preselect the tenant if ?tenant_id= is present in the URL ("View Full SOA" from Tenant Inquiry, D.5)
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const tid = params.get("tenant_id");
    if (tid && /^\d+$/.test(tid)) {
      autoShow.current = true;
      setSoa(null);
      setTenant({ tenant_id: Number(tid), full_name: "" });
    }
  }, [location.search]);

  // W-33 step 2: the PDF and the Excel file of the statement on the screen (its tenant, stall and month)
  async function handleDownload(type) {
    if (!soa) return;
    setDownloading(type);
    try {
      await downloadStatementFile(soa.tenant_id, soa.stall_id, soa.month, type);
    } catch (e) {
      setError(e?.message || "The download failed.");
    } finally {
      setDownloading("");
    }
  }

  // W-69: Print opens the market's PDF of the statement on the screen in a new tab
  async function handlePrint() {
    if (!soa) return;
    setError(null);
    setDownloading("print");
    try {
      await openStatementPdf(soa.tenant_id, soa.stall_id, soa.month);
    } catch (e) {
      setError(e?.message || "The PDF could not be opened.");
    } finally {
      setDownloading("");
    }
  }

  return (
    <DashboardLayout>
      <DashboardNavbar className="no-print" />
      <MDBox py={3}>
        <MDTypography variant="h4" mb={2}>
          Statement of Account
        </MDTypography>

        {!canViewSoa(role) ? (
          <Alert severity="warning">You don&apos;t have access to SOA reports.</Alert>
        ) : (
          <>
            {/* Controls — hidden on print */}
            <Box className="no-print" mb={3}>
              <Stack
                direction={{ xs: "column", sm: "row" }}
                spacing={2}
                alignItems={{ xs: "stretch", sm: "flex-start" }}
                flexWrap="wrap"
              >
                <SoaTenantPicker value={tenant} onChange={(t) => choose(setTenant, t)} />
                <TextField
                  select
                  size="small"
                  label="Stall"
                  value={stallId}
                  onChange={(e) => choose(setStallId, e.target.value)}
                  disabled={stalls.length === 0}
                  sx={{ width: 180, "& .MuiInputBase-root": { height: 40 } }}
                >
                  {stalls.map((s) => (
                    <MenuItem key={s.stall_id} value={s.stall_id}>
                      {s.stall_number}
                    </MenuItem>
                  ))}
                </TextField>
                <TextField
                  size="small"
                  label="Month"
                  type="month"
                  value={month}
                  onChange={(e) => choose(setMonth, e.target.value)}
                  InputLabelProps={{ shrink: true }}
                  sx={{ width: 180 }}
                />
                <Button
                  variant="contained"
                  color="success"
                  disabled={!canGenerate || loading}
                  onClick={handleGenerate}
                  startIcon={<Icon>description</Icon>}
                >
                  Generate
                </Button>
              </Stack>
            </Box>

            {loading && <LinearProgress color="info" sx={{ mb: 2 }} />}

            {error && (
              <Alert severity="error" sx={{ mb: 2 }} className="no-print">
                {String(error)}
              </Alert>
            )}

            {/* SOA body — appears on screen and in print */}
            {soa && (
              <Box className="soa-print-area">
                {/* Header */}
                <Stack
                  direction={{ xs: "column", sm: "row" }}
                  justifyContent="space-between"
                  alignItems={{ xs: "flex-start", sm: "center" }}
                  mb={1}
                >
                  <Box>
                    <MDTypography variant="h5" fontWeight="bold">
                      {soa.tenant_name}
                    </MDTypography>
                    <MDTypography variant="body2" color="secondary">
                      {soa.tenant_code} &nbsp;|&nbsp; Stall {soa.stall_number} &nbsp;|&nbsp; Month:{" "}
                      {soa.month}
                    </MDTypography>
                    <MDTypography variant="body2" color="secondary">
                      Payments up to: {soa.statement_date} &nbsp;|&nbsp; Previous balance as of{" "}
                      {soa.cutoff}
                    </MDTypography>
                  </Box>

                  {/* Action buttons — hidden on print */}
                  <Stack direction="row" spacing={1} className="no-print">
                    <Button
                      variant="outlined"
                      startIcon={<Icon>print</Icon>}
                      onClick={handlePrint}
                      disabled={!!downloading}
                    >
                      Print
                    </Button>
                    <Button
                      variant="outlined"
                      startIcon={<Icon>picture_as_pdf</Icon>}
                      onClick={() => handleDownload("pdf")}
                      disabled={!!downloading}
                    >
                      PDF
                    </Button>
                    <Button
                      variant="outlined"
                      startIcon={<Icon>table_view</Icon>}
                      onClick={() => handleDownload("xlsx")}
                      disabled={!!downloading}
                    >
                      Excel
                    </Button>
                  </Stack>
                </Stack>

                <Divider sx={{ mb: 1 }} />

                <SoaStallStatement statement={soa} />

                {/* Invoice table */}
                <MDTypography variant="overline" color="text" display="block" mt={2}>
                  Invoices
                </MDTypography>
                <SoaTable invoices={soa.invoices} />

                {/* Print-only footer */}
                <Box mt={2} sx={{ display: "none", "@media print": { display: "block" } }}>
                  <Divider />
                  <MDTypography variant="caption" color="secondary">
                    Generated by {getUsername()} &nbsp;|&nbsp; PalengkeProPH &nbsp;|&nbsp;{" "}
                    {soa.statement_date}
                  </MDTypography>
                </Box>
              </Box>
            )}
          </>
        )}
      </MDBox>
    </DashboardLayout>
  );
}
