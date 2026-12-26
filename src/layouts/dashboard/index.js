/**
=========================================================
* Material Dashboard 2 React - v2.2.0
=========================================================

* Product Page: https://www.creative-tim.com/product/material-dashboard-react
* Copyright 2023 Creative Tim (https://www.creative-tim.com)

Coded by www.creative-tim.com

 =========================================================

* The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.
*/
import React, { useState, useEffect } from "react";
import PropTypes from "prop-types";
import { Navigate, useNavigate } from "react-router-dom";
import CircularProgress from "@mui/material/CircularProgress";
import Alert from "@mui/material/Alert";
import Grid from "@mui/material/Grid";
import Icon from "@mui/material/Icon";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import LinearProgress from "@mui/material/LinearProgress";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import ComplexStatisticsCard from "examples/Cards/StatisticsCards/ComplexStatisticsCard";
import DashboardLayout from "examples/LayoutContainers/DashboardLayout";
import DashboardNavbar from "examples/Navbars/DashboardNavbar";
import MDBox from "components/MDBox";
import MDTypography from "components/MDTypography";
import { getCashPosition } from "api/cashPosition";
import { getMarket } from "api/markets";
import {
  ACCOUNTABILITY_DISCLAIMER,
  ACCOUNTABILITY_NAME,
  accountabilityTotal,
  cashAmount,
} from "utils/cashAccountability";
import useProfile from "layouts/profile/hooks/useProfile";
import { authFetch, getAccessToken, getRefreshToken, hasSession } from "utils/session";
import APPlaceholder from "./APPlaceholder";
import RoleWelcome, { ROLES_WITH_OWN_DASHBOARD, sidebarLinksForRole } from "./RoleWelcome";

const API_URL =
  process.env.REACT_APP_API_URL ||
  `${window.location.protocol}//${window.location.hostname}:8000/api`;

const peso = (v) => `₱${Number(v ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}`;

// Task #106 — cash-position summary cards. Mirrors cash-position/index.js's
// getAccountTypes() bucket naming (destination_type-dependent pending/settled keys).
function pendingKey(destinationType) {
  return destinationType === "LGU_TREASURY" ? "LGU_TREASURY_PENDING" : "BANK_PENDING";
}

// W-67 (D-3 DASH): what a card from the cash answer shows. Three states, never a made-up ₱0.00:
// loading ("…"), not loaded ("—": a failed request, no market, or an amount this card needs isn't usable),
// loaded (the amount, a real zero too, with the card's normal label).
function cashCard(status, amount, label) {
  if (status === "loading") return { count: "…", label: "loading" };
  if (status === "failed" || amount === null) return { count: "—", label: "not loaded" };
  return { count: peso(amount), label };
}

// Wraps ComplexStatisticsCard (no onClick support of its own) with
// click-through to the full Cash Position page.
function ClickableStatCard({ onClick, ...cardProps }) {
  return (
    <MDBox onClick={onClick} sx={{ cursor: "pointer" }}>
      <ComplexStatisticsCard {...cardProps} />
    </MDBox>
  );
}
ClickableStatCard.propTypes = { onClick: PropTypes.func.isRequired };

function arStatus(error, loading) {
  if (error) return "failed";
  return loading ? "loading" : "answered";
}

// W-70 (MDU-084): the three cards of the Accounts Receivable Dashboard, from the answer the page already gets.
// Each card has its own three states (loading "…", not loaded "—", loaded), never a made-up zero. A figure is usable
// only if cashAmount accepts it; a count must also be a whole number, 0 or more.
function ArCards({ status, kpis, onOpen }) {
  const whole = (value) => (Number.isInteger(value) && value >= 0 ? value : null);
  const leases = whole(cashAmount({ totals: kpis?.occupancy }, "active_leases"));
  const debtors = whole(cashAmount({ totals: kpis?.arrears }, "debtor_count"));
  const owed = cashAmount({ totals: kpis?.arrears }, "total_outstanding");
  const collected = cashAmount({ totals: kpis?.collections }, "total_payments");
  const leasesCard = cashCard(status, leases, "status Active");
  if (status === "answered" && leases !== null) leasesCard.count = String(leases);
  const unpaidCard = cashCard(
    status,
    debtors === null ? null : owed,
    `Tenants: ${debtors} · also bills not due yet`
  );
  const collectedCard = cashCard(status, collected, "also payments not posted yet");
  return (
    <MDBox mt={3} mb={1}>
      <Grid container spacing={3}>
        <Grid item xs={12} sm={6} md={4}>
          <ClickableStatCard
            onClick={() => onOpen("/Leases")}
            color="info"
            icon={<Icon fontSize="large">assignment</Icon>}
            title="Active leases"
            count={leasesCard.count}
            percentage={{ color: "info", amount: "", label: leasesCard.label }}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={4}>
          <ClickableStatCard
            onClick={() => onOpen("/aging")}
            color="warning"
            icon={<Icon fontSize="large">receipt_long</Icon>}
            title="Unpaid bills"
            count={unpaidCard.count}
            percentage={{ color: "warning", amount: "", label: unpaidCard.label }}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={4}>
          <ClickableStatCard
            onClick={() => onOpen("/reports")}
            color="success"
            icon={<Icon fontSize="large">payments</Icon>}
            title="Collections this month"
            count={collectedCard.count}
            percentage={{ color: "success", amount: "", label: collectedCard.label }}
          />
        </Grid>
      </Grid>
    </MDBox>
  );
}
ArCards.propTypes = {
  status: PropTypes.string.isRequired,
  kpis: PropTypes.object, // eslint-disable-line react/forbid-prop-types
  onOpen: PropTypes.func.isRequired,
};
ArCards.defaultProps = { kpis: null };

// Arrears aging buckets — shown to admin & executive (aggregate ₱, no transaction rows).
function AgingCard({ arrears }) {
  const buckets = arrears?.buckets || {};
  const order = ["0-30", "31-60", "61-90", "90+"];
  const total = Number(arrears?.total_outstanding ?? 0) || 1;
  return (
    <Card sx={{ height: "100%" }}>
      <CardContent>
        <MDTypography variant="h6" gutterBottom>
          Arrears Aging {arrears?.as_of ? `(as of ${arrears.as_of})` : ""}
        </MDTypography>
        {order.map((k) => {
          const val = Number(buckets[k] ?? 0);
          const pct = (val / total) * 100;
          return (
            <MDBox key={k} mb={1}>
              <MDBox display="flex" justifyContent="space-between">
                <MDTypography variant="caption" fontWeight="bold">
                  {k} days
                </MDTypography>
                <MDTypography variant="caption">{peso(val)}</MDTypography>
              </MDBox>
              <LinearProgress
                variant="determinate"
                value={Math.min(pct, 100)}
                color={k === "90+" ? "error" : "warning"}
              />
            </MDBox>
          );
        })}
      </CardContent>
    </Card>
  );
}
AgingCard.propTypes = { arrears: PropTypes.object }; // eslint-disable-line react/forbid-prop-types
AgingCard.defaultProps = { arrears: null };

// Stall occupancy grouped by section.
function SectionOccupancyCard({ sections }) {
  return (
    <Card sx={{ height: "100%" }}>
      <CardContent>
        <MDTypography variant="h6" gutterBottom>
          Occupancy by Section
        </MDTypography>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Section</TableCell>
              <TableCell align="right">Occupied / Total</TableCell>
              <TableCell align="right">%</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {(sections || []).map((s) => (
              <TableRow key={s.section}>
                <TableCell>{s.section}</TableCell>
                <TableCell align="right">{`${s.occupied} / ${s.total}`}</TableCell>
                <TableCell align="right">{s.occupancy_pct}%</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
SectionOccupancyCard.propTypes = { sections: PropTypes.array }; // eslint-disable-line react/forbid-prop-types
SectionOccupancyCard.defaultProps = { sections: [] };

// Per-collector collections — operational detail (admin/manager only, NOT executive).
function CollectionsByCollectorCard({ rows }) {
  return (
    <Card sx={{ height: "100%" }}>
      <CardContent>
        <MDTypography variant="h6" gutterBottom>
          Collections by Collector
        </MDTypography>
        {rows && rows.length ? (
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Collector</TableCell>
                <TableCell align="right">Total</TableCell>
                <TableCell align="right">Txns</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.map((r) => (
                <TableRow key={r.collector_id}>
                  <TableCell>{r.collector}</TableCell>
                  <TableCell align="right">{peso(r.total)}</TableCell>
                  <TableCell align="right">{r.txn_count}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <MDTypography variant="caption" color="text">
            No collections in the selected period.
          </MDTypography>
        )}
      </CardContent>
    </Card>
  );
}
CollectionsByCollectorCard.propTypes = { rows: PropTypes.array }; // eslint-disable-line react/forbid-prop-types
CollectionsByCollectorCard.defaultProps = { rows: [] };

// JWT helper for role
function getRoleFromToken() {
  const token = getAccessToken() || getRefreshToken();
  if (!token) return "guest";
  try {
    const payload = JSON.parse(atob(token.split(".")[1]));
    return payload.role || "guest";
  } catch (e) {
    return "guest";
  }
}

export default function Dashboard() {
  const navigate = useNavigate();
  const [stats, setStats] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [refresh, setRefresh] = useState(false);

  // 1. Auth check (do NOT early-return before hooks — that breaks the Rules of Hooks)
  // BUG-177: a refresh token alone is still a session (the access token is renewed on the first 401).
  const token = hasSession();
  const rawRole = getRoleFromToken();
  // Market Administrator (and the admin_staff alias) are full market admins → admin dashboard.
  // Executive is NOT promoted to admin (doc 21 §6): they get an aggregates-only branch with
  // no per-collector / per-transaction detail.
  const ADMIN_DASHBOARD_ROLES = ["market_administrator", "admin_staff"];
  const role = ADMIN_DASHBOARD_ROLES.includes(rawRole) ? "admin" : rawRole;

  // Task #106 — cash-position summary cards for the 4 oversight roles.
  // Confirmed ADMIN_DASHBOARD_ROLES does NOT include finance_head today (it
  // falls through to the "Unknown Role" branch below), so finance gets its
  // own explicit branch here rather than merging into "admin".
  const CASH_CARD_ROLES = ["admin", "market_manager", "executive", "finance_head"];
  const { userProfile, loading: profileLoading } = useProfile();
  const [marketCode, setMarketCode] = useState("");
  const [cashPosition, setCashPosition] = useState(null);
  const [cashStatus, setCashStatus] = useState("loading"); // loading | answered | failed

  useEffect(() => {
    if (profileLoading) return;
    const id = userProfile?.primary_market ?? userProfile?.primary_market_id;
    if (!id) {
      setCashStatus("failed"); // no market, so no request will be sent
      return;
    }
    getMarket(id)
      .then((m) => {
        if (m.code) setMarketCode(m.code);
        else setCashStatus("failed");
      })
      .catch(() => setCashStatus("failed"));
  }, [userProfile, profileLoading]);

  useEffect(() => {
    if (!marketCode || !CASH_CARD_ROLES.includes(role)) return;
    getCashPosition(marketCode)
      .then((d) => {
        setCashPosition(d);
        setCashStatus("answered");
      })
      .catch(() => setCashStatus("failed"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [marketCode, role]);

  // 2. Data fetch
  useEffect(() => {
    if (!token) return;
    setLoading(true);
    setError(null);

    // BUG-177: authFetch refreshes on a 401 and signs out (both tokens, to the sign-in page) only if
    // there is no refresh token or the refresh fails.
    authFetch(`${API_URL}/dashboard/admin-market/`)
      .then((res) => {
        if (res.status === 401) {
          return; // authFetch has already signed the user out
        }
        if (res.status === 403) {
          // Authenticated but not authorized for admin-market view (e.g. collector role).
          // Do NOT force logout — 403 means the token is valid, just insufficient permissions.
          throw new Error("You do not have permission to view this dashboard.");
        }
        if (!res.ok) throw new Error("Could not load dashboard data.");
        return res.json();
      })
      .then((data) => {
        setStats(data);
        setLoading(false);
      })
      .catch((err) => {
        setError(err.message || "Could not load dashboard data.");
        setLoading(false);
      });
    // eslint-disable-next-line
  }, [refresh]);

  const handleRefresh = () => setRefresh((r) => !r);

  // Now that all hooks have run, it is safe to redirect unauthenticated users.
  if (!token) {
    return <Navigate to="/authentication/sign-in" replace />;
  }

  // A/P placeholder — backend signals Tier 2 upsell (D16 / BUG #20)
  if (!loading && !error && stats.placeholder === true) {
    return <APPlaceholder data={stats} />;
  }

  // BUG-181 (D181-1): a role with no Dashboard branch of its own gets a welcome card with links to its sidebar screens.
  if (role && !ROLES_WITH_OWN_DASHBOARD.includes(role)) {
    // Loaded here, not at the top: routes.js imports this screen (a cycle), and only this branch needs the list.
    // eslint-disable-next-line global-require
    const { default: routes } = require("routes");
    const fullName = [userProfile?.first_name, userProfile?.last_name].filter(Boolean).join(" ");
    return (
      <DashboardLayout>
        <DashboardNavbar />
        {role === "accounts_receivable" && (
          <ArCards status={arStatus(error, loading)} kpis={stats?.kpis} onOpen={navigate} />
        )}
        <RoleWelcome
          name={fullName || userProfile?.full_name || userProfile?.username || ""}
          links={sidebarLinksForRole(routes, rawRole)}
          onOpen={navigate}
        />
      </DashboardLayout>
    );
  }

  // Derived cash-position bucket totals (Task #106) — computed once here so
  // both role branches below can reuse them.
  const destinationType = cashPosition?.market?.destination_type ?? "BANK";
  const totalCard = cashCard(
    cashStatus,
    accountabilityTotal(cashPosition),
    ACCOUNTABILITY_DISCLAIMER
  );
  const pocketCard = cashCard(
    cashStatus,
    cashAmount(cashPosition, "COLLECTOR_POCKET"),
    "not yet handed over"
  );
  const pendingCard = cashCard(
    cashStatus,
    cashAmount(cashPosition, pendingKey(destinationType)),
    "pending deposits"
  );
  const goToCashPosition = () => navigate("/cash-position");
  // W-38: the cashier's "Today's Collections" card line, one figure per tender
  const tender = stats.kpis?.today?.collections?.by_tender || {};
  const todayTenders = [
    ["Cash", "cash"],
    ["E-wallet", "e_wallet"],
    ["Bank", "bank"],
    ["Check", "check"],
  ]
    .map(([name, key]) => `${name} ${peso(tender[key])}`)
    .join(" · ");

  // 3. Normal role-based dashboard UI
  return (
    <DashboardLayout>
      <DashboardNavbar />
      <Grid container justifyContent="flex-end" sx={{ mb: 2 }}>
        <Grid item>
          <Button onClick={handleRefresh} variant="outlined" startIcon={<Icon>refresh</Icon>}>
            Refresh
          </Button>
        </Grid>
      </Grid>
      {loading ? (
        <Grid container justifyContent="center" alignItems="center" style={{ minHeight: 200 }}>
          <CircularProgress />
        </Grid>
      ) : error ? (
        <Alert severity="error">{error}</Alert>
      ) : (
        <Grid container spacing={3}>
          {/* Admin/Market Manager/Finance Head — Task #106 update: finance_head
              gets the identical cash-position card layout, not a separate widget */}
          {(role === "admin" || role === "market_manager" || role === "finance_head") && (
            <>
              {/* Task #106 — cash position summary, click-through to /cash-position */}
              <Grid item xs={12} md={6}>
                <ClickableStatCard
                  onClick={goToCashPosition}
                  color="dark"
                  icon={<Icon fontSize="large">account_balance</Icon>}
                  title={ACCOUNTABILITY_NAME}
                  count={totalCard.count}
                  percentage={{ color: "dark", amount: "", label: totalCard.label }}
                />
              </Grid>
              <Grid item xs={12} md={6}>
                <ClickableStatCard
                  onClick={goToCashPosition}
                  color="info"
                  icon={<Icon fontSize="large">account_balance_wallet</Icon>}
                  title="In Collector Pockets"
                  count={pocketCard.count}
                  percentage={{ color: "info", amount: "", label: pocketCard.label }}
                />
              </Grid>

              <Grid item xs={12} sm={6} md={3}>
                <ComplexStatisticsCard
                  color="info"
                  icon={<Icon fontSize="large">groups</Icon>}
                  title="Tenants with active lease"
                  count={stats.kpis?.occupancy?.total_tenants ?? 0}
                  percentage={{ color: "success", amount: "", label: "" }}
                />
              </Grid>
              <Grid item xs={12} sm={6} md={3}>
                <ComplexStatisticsCard
                  color="success"
                  icon={<Icon fontSize="large">storefront</Icon>}
                  title="Total Stalls"
                  count={stats.kpis?.occupancy?.total_stalls ?? 0}
                  percentage={{ color: "success", amount: "", label: "" }}
                />
              </Grid>
              <Grid item xs={12} sm={6} md={3}>
                <ComplexStatisticsCard
                  color="warning"
                  icon={<Icon fontSize="large">assignment</Icon>}
                  title="Active Leases"
                  count={stats.kpis?.occupancy?.active_leases ?? 0}
                  percentage={{ color: "success", amount: "", label: "" }}
                />
              </Grid>
              <Grid item xs={12} sm={6} md={3}>
                <ComplexStatisticsCard
                  color="primary"
                  icon={<Icon fontSize="large">payments</Icon>}
                  title="Total Payments"
                  count={`₱${Number(
                    stats.kpis?.collections?.total_payments ?? 0
                  ).toLocaleString()}`}
                  percentage={{ color: "success", amount: "", label: "" }}
                />
              </Grid>
              <Grid item xs={12} sm={6} md={3}>
                <ComplexStatisticsCard
                  color="error"
                  icon={<Icon fontSize="large">account_balance_wallet</Icon>}
                  title="Outstanding Arrears"
                  count={peso(stats.kpis?.arrears?.total_outstanding)}
                  percentage={{ color: "error", amount: "", label: "total receivable" }}
                />
              </Grid>
              <Grid item xs={12} sm={6} md={3}>
                <ComplexStatisticsCard
                  color="warning"
                  icon={<Icon fontSize="large">person_off</Icon>}
                  title="Debtors"
                  count={stats.kpis?.arrears?.debtor_count ?? 0}
                  percentage={{ color: "warning", amount: "", label: "tenants with balance" }}
                />
              </Grid>

              {/* Breakdowns */}
              <Grid item xs={12} md={4}>
                <AgingCard arrears={stats.kpis?.arrears} />
              </Grid>
              <Grid item xs={12} md={4}>
                <SectionOccupancyCard sections={stats.kpis?.occupancy_by_section} />
              </Grid>
              <Grid item xs={12} md={4}>
                <CollectionsByCollectorCard rows={stats.kpis?.collections_by_collector} />
              </Grid>
            </>
          )}

          {/* Executive — aggregates only (doc 21 §6): KPI cards + aging, NO collector/txn detail */}
          {role === "executive" && (
            <>
              {/* Task #106 — cash position summary, click-through to /cash-position */}
              <Grid item xs={12} md={6}>
                <ClickableStatCard
                  onClick={goToCashPosition}
                  color="dark"
                  icon={<Icon fontSize="large">account_balance</Icon>}
                  title={ACCOUNTABILITY_NAME}
                  count={totalCard.count}
                  percentage={{ color: "dark", amount: "", label: totalCard.label }}
                />
              </Grid>
              <Grid item xs={12} md={6}>
                <ClickableStatCard
                  onClick={goToCashPosition}
                  color="warning"
                  icon={<Icon fontSize="large">sync_alt</Icon>}
                  title="Cash In Transit"
                  count={pendingCard.count}
                  percentage={{ color: "warning", amount: "", label: pendingCard.label }}
                />
              </Grid>

              <Grid item xs={12} sm={6} md={3}>
                <ComplexStatisticsCard
                  color="info"
                  icon={<Icon fontSize="large">store</Icon>}
                  title="Occupancy"
                  count={`${stats.kpis?.occupancy?.occupancy_pct ?? 0}%`}
                  percentage={{
                    color: "info",
                    amount: "",
                    label: `${stats.kpis?.occupancy?.active_leases ?? 0} active leases`,
                  }}
                />
              </Grid>
              <Grid item xs={12} sm={6} md={3}>
                <ComplexStatisticsCard
                  color="success"
                  icon={<Icon fontSize="large">groups</Icon>}
                  title="Tenants with active lease"
                  count={stats.kpis?.occupancy?.total_tenants ?? 0}
                  percentage={{ color: "success", amount: "", label: "" }}
                />
              </Grid>
              <Grid item xs={12} sm={6} md={3}>
                <ComplexStatisticsCard
                  color="error"
                  icon={<Icon fontSize="large">account_balance_wallet</Icon>}
                  title="Outstanding Arrears"
                  count={peso(stats.kpis?.arrears?.total_outstanding)}
                  percentage={{ color: "error", amount: "", label: "total receivable" }}
                />
              </Grid>
              <Grid item xs={12} sm={6} md={3}>
                <ComplexStatisticsCard
                  color="warning"
                  icon={<Icon fontSize="large">person_off</Icon>}
                  title="Debtors"
                  count={stats.kpis?.arrears?.debtor_count ?? 0}
                  percentage={{ color: "warning", amount: "", label: "tenants with balance" }}
                />
              </Grid>
              <Grid item xs={12} md={6}>
                <AgingCard arrears={stats.kpis?.arrears} />
              </Grid>
              <Grid item xs={12} md={6}>
                <SectionOccupancyCard sections={stats.kpis?.occupancy_by_section} />
              </Grid>
            </>
          )}

          {/* Collector */}
          {role === "collector" && (
            <Grid item xs={12} sm={6} md={4}>
              <ComplexStatisticsCard
                color="primary"
                icon={<Icon fontSize="large">payments</Icon>}
                title="Today's Collections"
                count={`₱${stats.todays_collections?.toLocaleString() ?? "0"}`}
                percentage={{ color: "success", amount: "", label: "" }}
              />
            </Grid>
          )}

          {/* Cashier — treasury operations: collections received + occupancy snapshot (BUG #23) */}
          {role === "cashier" && (
            <>
              {/* W-38 (D217): today's figures, then End of Day still to do (click opens End of Day) */}
              <Grid item xs={12} sm={6} md={4}>
                <ComplexStatisticsCard
                  color="info"
                  icon={<Icon fontSize="large">today</Icon>}
                  title="Today's Collections"
                  count={peso(stats.kpis?.today?.collections?.total_payments)}
                  percentage={{
                    color: "text",
                    amount: "",
                    label: `${todayTenders} · ${stats.kpis?.today?.date ?? ""}`,
                  }}
                />
              </Grid>
              <Grid item xs={12} sm={6} md={4}>
                <ClickableStatCard
                  onClick={() => navigate("/eod-collection")}
                  color="warning"
                  icon={<Icon fontSize="large">pending_actions</Icon>}
                  title="End of Day still to do"
                  count={stats.kpis?.today?.end_of_day?.still_open ?? 0}
                  percentage={{
                    color: "text",
                    amount: "",
                    label: `${stats.kpis?.today?.end_of_day?.to_verify ?? 0} to verify · ${
                      stats.kpis?.today?.end_of_day?.with_ar ?? 0
                    } with A/R · ${stats.kpis?.today?.end_of_day?.no_count ?? 0} without a count`,
                  }}
                />
              </Grid>
              <Grid item xs={12} sm={6} md={4}>
                <ComplexStatisticsCard
                  color="primary"
                  icon={<Icon fontSize="large">payments</Icon>}
                  title="Collections (MTD)"
                  count={`₱${Number(stats.kpis?.collections?.total_payments ?? 0).toLocaleString()}`}
                  percentage={{ color: "success", amount: "", label: "" }}
                />
              </Grid>
              {/* W-57 (D217-3): January 1 to today, same markets */}
              <Grid item xs={12} sm={6} md={4}>
                <ComplexStatisticsCard
                  color="primary"
                  icon={<Icon fontSize="large">calendar_month</Icon>}
                  title="Collections this year"
                  count={peso(stats.kpis?.today?.year?.total_payments)}
                  percentage={{
                    color: "text",
                    amount: "",
                    label: `${stats.kpis?.today?.year?.period?.start ?? ""} to ${
                      stats.kpis?.today?.year?.period?.end ?? ""
                    }`,
                  }}
                />
              </Grid>
              <Grid item xs={12} sm={6} md={4}>
                <ComplexStatisticsCard
                  color="success"
                  icon={<Icon fontSize="large">storefront</Icon>}
                  title="Occupied Stalls"
                  count={stats.kpis?.occupancy?.active_leases ?? 0}
                  percentage={{ color: "success", amount: "", label: `of ${stats.kpis?.occupancy?.total_stalls ?? 0}` }}
                />
              </Grid>
            </>
          )}

          {/* Tenant */}
          {role === "tenant" && (
            <>
              <Grid item xs={12} sm={6} md={4}>
                <ComplexStatisticsCard
                  color="info"
                  icon={<Icon fontSize="large">storefront</Icon>}
                  title="My Stalls"
                  count={stats.my_stalls ?? 0}
                  percentage={{ color: "success", amount: "", label: "" }}
                />
              </Grid>
              <Grid item xs={12} sm={6} md={4}>
                <ComplexStatisticsCard
                  color="success"
                  icon={<Icon fontSize="large">assignment</Icon>}
                  title="My Leases"
                  count={stats.my_leases ?? 0}
                  percentage={{ color: "success", amount: "", label: "" }}
                />
              </Grid>
              <Grid item xs={12} sm={6} md={4}>
                <ComplexStatisticsCard
                  color="primary"
                  icon={<Icon fontSize="large">payments</Icon>}
                  title="My Payments"
                  count={`₱${stats.my_payments?.toLocaleString() ?? "0"}`}
                  percentage={{ color: "success", amount: "", label: "" }}
                />
              </Grid>
            </>
          )}

          {/* Guest */}
          {role === "guest" && (
            <Grid item xs={12} md={6}>
              <ComplexStatisticsCard
                color="info"
                icon={<Icon fontSize="large">person</Icon>}
                title="Welcome, Guest!"
                count=""
                percentage={{
                  color: "info",
                  amount: "",
                  label: "Please log in to access your dashboard.",
                }}
              />
              <Button
                variant="outlined"
                color="primary"
                onClick={() => navigate("/authentication/sign-in")}
                sx={{ mt: 2, ml: 2 }}
              >
                Sign In
              </Button>
            </Grid>
          )}
        </Grid>
      )}
    </DashboardLayout>
  );
}
