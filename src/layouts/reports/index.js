import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { jwtDecode } from "jwt-decode";
import {
  Card,
  CardContent,
  Tabs,
  Tab,
  Stack,
  TextField,
  Button,
  Alert,
  LinearProgress,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
} from "@mui/material";

import DashboardLayout from "examples/LayoutContainers/DashboardLayout";
import DashboardNavbar from "examples/Navbars/DashboardNavbar";
import MDBox from "components/MDBox";
import MDTypography from "components/MDTypography";

import { canViewReports } from "utils/permissions";
import {
  getAging,
  getCollections,
  getDelinquent,
  getOccupancy,
  getExpiration,
} from "./api/reports";

function getRole() {
  const t = localStorage.getItem("access_token") || sessionStorage.getItem("access_token");
  try {
    return (jwtDecode(t).role || "").toLowerCase();
  } catch (e) {
    return "";
  }
}

const peso = (v) => `₱${Number(v ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}`;

// W-90 (MDU-089): the four buckets of GET /api/finance/aging/ (by_bucket), labelled as on the Aging page's chart.
const AGING_BUCKETS = [
  ["current", "Current"],
  ["d31_60", "31–60 Days"],
  ["d61_90", "61–90 Days"],
  ["d90_plus", "90+ Days"],
];

const TABS = ["SOA", "Aging", "Collections", "Occupancy", "Lease Expiration", "Delinquent"];

function SimpleTable({ columns, rows }) {
  return (
    <Table size="small">
      <TableHead>
        <TableRow>
          {columns.map((c) => (
            <TableCell key={c.key} align={c.align || "left"}>
              {c.label}
            </TableCell>
          ))}
        </TableRow>
      </TableHead>
      <TableBody>
        {rows.map((r, i) => (
          <TableRow key={i}>
            {columns.map((c) => (
              <TableCell key={c.key} align={c.align || "left"}>
                {c.render ? c.render(r) : r[c.key]}
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

export default function Reports() {
  const role = getRole();
  const allowed = canViewReports(role);

  const navigate = useNavigate();
  const [tab, setTab] = useState(0);
  const [market, setMarket] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [data, setData] = useState(null);

  const load = async (idx) => {
    setError(null);
    setData(null);
    if (idx === 0) return; // the SOA tab only points to the Statement of Account screen
    setLoading(true);
    try {
      const m = market.trim() || undefined;
      const fetchers = [
        null,
        () => getAging(m),
        () => getCollections(m, "mtd"),
        () => getOccupancy(m),
        () => getExpiration(m, 365),
        () => getDelinquent(m),
      ];
      setData(await fetchers[idx]());
    } catch (e) {
      setError(e?.response?.data?.detail || e.message || "Failed to load report.");
    } finally {
      setLoading(false);
    }
  };

  const onTab = (_e, v) => {
    setTab(v);
    load(v);
  };

  return (
    <DashboardLayout>
      <DashboardNavbar />
      <MDBox py={3}>
        <MDTypography variant="h4" mb={1}>
          Reports
        </MDTypography>
        {!allowed ? (
          <Alert severity="warning">You don&apos;t have access to reports.</Alert>
        ) : (
          <Card>
            <CardContent>
              <Stack direction="row" spacing={2} alignItems="center" mb={2}>
                <Tabs value={tab} onChange={onTab} variant="scrollable" scrollButtons="auto">
                  {TABS.map((t) => (
                    <Tab key={t} label={t} />
                  ))}
                </Tabs>
              </Stack>
              <Stack direction="row" spacing={2} alignItems="center" mb={2}>
                <TextField
                  size="small"
                  label="Market code (blank = all)"
                  value={market}
                  onChange={(e) => setMarket(e.target.value)}
                  sx={{ width: 220 }}
                />
                {tab !== 0 && (
                  <Button variant="outlined" onClick={() => load(tab)}>
                    Refresh
                  </Button>
                )}
              </Stack>

              {loading && <LinearProgress color="info" sx={{ mb: 2 }} />}
              {error && (
                <Alert severity="error" sx={{ mb: 2 }}>
                  {String(error)}
                </Alert>
              )}

              {/* SOA: statements are on the Statement of Account screen (D153-3) */}
              {tab === 0 && (
                <MDBox>
                  <MDTypography variant="body2" mb={2}>
                    Statements are on the Statement of Account screen.
                  </MDTypography>
                  <Button variant="contained" color="success" onClick={() => navigate("/soa")}>
                    Open Statement of Account
                  </Button>
                </MDBox>
              )}

              {/* Aging */}
              {tab === 1 && data && (
                <MDBox>
                  <MDTypography variant="h6" mb={1}>
                    Outstanding {peso(data.by_bucket?.total)} · {data.by_bucket?.tenant_count}{" "}
                    tenants (as of {data.as_of})
                  </MDTypography>
                  <SimpleTable
                    columns={[
                      { key: "bucket", label: "Bucket" },
                      { key: "amount", label: "Amount", align: "right" },
                    ]}
                    rows={AGING_BUCKETS.map(([key, bucket]) => ({
                      bucket,
                      amount: peso(data.by_bucket?.[key]),
                    }))}
                  />
                </MDBox>
              )}

              {/* Collections */}
              {tab === 2 && data && (
                <SimpleTable
                  columns={[
                    { key: "collector", label: "Collector" },
                    { key: "total", label: "Total", align: "right", render: (r) => peso(r.total) },
                    { key: "txn_count", label: "Txns", align: "right" },
                  ]}
                  rows={data.by_collector || []}
                />
              )}

              {/* Occupancy */}
              {tab === 3 && data && (
                <SimpleTable
                  columns={[
                    { key: "section", label: "Section" },
                    { key: "occupied", label: "Occupied", align: "right" },
                    { key: "total", label: "Total", align: "right" },
                    { key: "occupancy_pct", label: "%", align: "right" },
                  ]}
                  rows={data.by_section || []}
                />
              )}

              {/* Lease Expiration */}
              {tab === 4 && data && (
                <SimpleTable
                  columns={[
                    { key: "tenant", label: "Tenant" },
                    { key: "stall", label: "Stall" },
                    { key: "end_date", label: "End date" },
                    { key: "days_left", label: "Days left", align: "right" },
                  ]}
                  rows={data.results || []}
                />
              )}

              {/* Delinquent */}
              {tab === 5 && data && (
                <SimpleTable
                  columns={[
                    { key: "tenant", label: "Tenant" },
                    { key: "balance", label: "Balance", align: "right", render: (r) => peso(r.balance) },
                  ]}
                  rows={data.results || []}
                />
              )}
            </CardContent>
          </Card>
        )}
      </MDBox>
    </DashboardLayout>
  );
}
