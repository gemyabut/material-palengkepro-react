/**
=========================================================
* Material Dashboard 2 React - v2.2.0
=========================================================
* Product Page: https://www.creative-tim.com/product/material-dashboard-react
* Copyright 2023 Creative Tim (https://www.creative-tim.com)
=========================================================

Route metadata (Unit 26 / DEC-055):
  sidenavGroup  — sidebar section key (null = shown above all sections, no header)
  allowedRoles  — role codes that can see this sidebar entry
  signerRole    — true: Monthly Close required signers get "SIGNS" badge
  type:"collapse" — sidebar-visible + routable
  type:"route"    — routable, NOT shown in sidebar (detail pages / auth / portal)
*/

// Material Dashboard 2 React layouts
import Dashboard from "layouts/dashboard";
import Invoices from "layouts/invoices";
import InvoiceDetail from "layouts/invoices/detail";
import Leases from "layouts/leases";
import Stalls from "layouts/stalls";
import StallDetailPage from "layouts/stalls/StallDetailPage";
import Tenants from "layouts/tenants";
import TenantDetailPage from "layouts/tenants/TenantDetailPage";
import SpreadsheetUpload from "layouts/spreadsheet-upload";
import Reports from "layouts/reports";
import SoaPage from "layouts/soa";
import AgingDashboard from "layouts/aging";
import CashPositionDashboard from "layouts/cash-position";
import DepositBatchListPage from "layouts/deposit-batches";
import DepositBatchDetailPage from "layouts/deposit-batches/detail";
import CreateDepositBatchPage from "layouts/deposit-batches/create";
import DeductionApprovalQueue from "layouts/deposit-batches/components/DeductionApprovalQueue";
import EodCashCountPage from "layouts/eod-collection";
import SubmitEodCountPage from "layouts/eod-collection/submit";
import CashVerificationPage from "layouts/eod-collection/verify-cash";
import PostPaymentsPage from "layouts/eod-collection/post-payments";
import CashierIntakeDetailPage from "layouts/cashier-intake/detail";
import PaymentDetailPage from "layouts/payments/detail";
import DailyVerificationPage from "layouts/daily-verification";
import BankReconciliationPage from "layouts/bank-reconciliation";
import CashAccountabilityPage from "layouts/cash-accountability";
import MonthlyClosePage from "layouts/monthly-close";
import CashExpensesPage from "layouts/cash-expenses";
import RequestCashExpensePage from "layouts/cash-expenses/new";
import TenantInquiry from "layouts/tenant-inquiry";
import Subscription from "layouts/subscription";
import Administration from "layouts/administration";
import OctalConsole from "layouts/octal-console";
import OctalConsoleDetail from "layouts/octal-console/detail";
import OctalInvoiceDetail from "layouts/octal-console/invoice-detail";
import SubscriptionPlans from "layouts/octal-console/plans";
import TenantPortal from "layouts/tenant-portal";
import TenantLogin from "layouts/tenant-portal/login";
import TenantChangePassword from "layouts/tenant-portal/change-password";
import TenantDashboard from "layouts/tenant-portal/dashboard";
import TenantSOA from "layouts/tenant-portal/soa";
import TenantPayments from "layouts/tenant-portal/payments";
import TenantDocumentUpload from "layouts/tenant-portal/document-upload";
import Profile from "layouts/profile";
import ChangePassword from "layouts/profile/change-password";
import Preferences from "layouts/preferences";
import Help from "layouts/help";
import Support from "layouts/support";
import About from "layouts/about";
import SignIn from "layouts/authentication/sign-in";
import ChangeTemporaryPassword from "layouts/authentication/change-temporary-password";
import ForgotPassword from "layouts/authentication/forgot-password";
import PasswordResetConfirm from "layouts/authentication/password-reset-confirm";
import ChargeTypeListPage from "layouts/settings/charge-types";
import ChargeTypeCreatePage from "layouts/settings/charge-types/create";
import ChargeTypeDetailPage from "layouts/settings/charge-types/detail";
import ExpenseCategoryListPage from "layouts/settings/expense-categories";
import ExpenseCategoryCreatePage from "layouts/settings/expense-categories/create";
import ExpenseCategoryDetailPage from "layouts/settings/expense-categories/detail";
import MarketUsersPage from "layouts/settings/users";

// react-router
import { Navigate } from "react-router-dom";

// @mui icons
import Icon from "@mui/material/Icon";

// DEC-055 role constants (Unit 26)
import {
  ROLE,
  TOP_TIER,
  ADMIN_OR_ABOVE,
  OPERATIONAL,
  SIDENAV_SECTIONS,
} from "constants/roles";

export { SIDENAV_SECTIONS };

// ---------------------------------------------------------------------------
// Routes — flat array preserved for App.js / React Router (getRoutes unchanged)
// Sidenav reads sidenavGroup + allowedRoles for filtered, grouped rendering.
// ---------------------------------------------------------------------------
const routes = [
  // =========================================================================
  // CROSS-CUTTING (sidenavGroup: null → renders above named sections)
  // =========================================================================
  {
    type: "collapse",
    name: "Dashboard",
    key: "dashboard",
    icon: <Icon fontSize="small">dashboard</Icon>,
    route: "/dashboard",
    component: <Dashboard />,
    sidenavGroup: null,
    // Octal lands on /octal-console instead (per role-based redirect). Collector and Accounting
    // Staff are left out: the dashboard API refuses both (dashboard/permissions.py).
    allowedRoles: OPERATIONAL.filter((r) => r !== ROLE.COL && r !== ROLE.ACC),
  },
  {
    type: "collapse",
    name: "Cash Position",
    key: "cash-position",
    icon: <Icon fontSize="small">account_balance_wallet</Icon>,
    route: "/cash-position",
    component: <CashPositionDashboard />,
    sidenavGroup: null,
    // BUG #15: leasing_officer removed; BUG #18: accounts_receivable removed (D15)
    // Tier 1 (2026-11-07): Accounting Staff + Collector (the server shows a collector only their own pocket).
    allowedRoles: [ROLE.EXEC, ROLE.FIN, ROLE.MKT, ROLE.ADM, ROLE.AP, ROLE.ACC, ROLE.CSH, ROLE.COL],
  },
  {
    type: "collapse",
    name: "Spreadsheet Upload",
    key: "spreadsheet-upload",
    icon: <Icon fontSize="small">table_view</Icon>,
    route: "/spreadsheet-upload",
    component: <SpreadsheetUpload />,
    sidenavGroup: null,
    // Every role the server gives at least one upload domain (csv_import DOMAIN_ALLOWED_ROLES);
    // which domains each sees comes from the server (GET /csv-import/my-domains/).
    allowedRoles: [ROLE.EXEC, ROLE.FIN, ROLE.MKT, ROLE.ADM, ROLE.LEA, ROLE.AR, ROLE.ACC, ROLE.CSH, ROLE.AP, ROLE.COL],
  },
  // Unit 27 F3: Upload Center retired — consolidated onto Spreadsheet Upload.

  // =========================================================================
  // CRM — Tenants > Stalls > Leases (F10 reorder: DEC-055 / F9)
  // =========================================================================
  {
    type: "collapse",
    name: "Tenants",
    key: "Tenants",
    icon: <Icon fontSize="small">people</Icon>,
    route: "/tenants",
    component: <Tenants />,
    sidenavGroup: "CRM",
    // Per patch matrix: TOP_TIER + ADM + LEA (edit); AR + CSH + COL (view-only but shown)
    allowedRoles: [ROLE.EXEC, ROLE.FIN, ROLE.MKT, ROLE.ADM, ROLE.LEA, ROLE.AR, ROLE.CSH, ROLE.COL],
  },
  {
    type: "route",
    key: "tenant-detail",
    route: "/tenants/:id",
    component: <TenantDetailPage />,
    allowedRoles: [ROLE.EXEC, ROLE.FIN, ROLE.MKT, ROLE.ADM, ROLE.LEA, ROLE.AR, ROLE.CSH, ROLE.COL],
  },
  {
    type: "collapse",
    name: "Stalls",
    key: "Stalls",
    icon: <Icon fontSize="small">storefront</Icon>,
    route: "/stalls",
    component: <Stalls />,
    sidenavGroup: "CRM",
    // Per patch matrix: TOP_TIER (✏) + ADM (✏) + LEA (👁) + COL (👁, Lead 2026-11-09) — AR + CSH excluded
    allowedRoles: [ROLE.EXEC, ROLE.FIN, ROLE.MKT, ROLE.ADM, ROLE.LEA, ROLE.COL],
  },
  {
    type: "route",
    key: "stall-detail",
    route: "/stalls/:id",
    component: <StallDetailPage />,
    allowedRoles: [ROLE.EXEC, ROLE.FIN, ROLE.MKT, ROLE.ADM, ROLE.LEA, ROLE.COL],
  },
  {
    type: "collapse",
    name: "Leases",
    key: "Leases",
    icon: <Icon fontSize="small">assignment</Icon>,
    route: "/Leases",
    component: <Leases />,
    sidenavGroup: "CRM",
    // TOP_TIER + ADM + LEA (edit); AR + COL read-only (Lead 2026-11-09).
    allowedRoles: [ROLE.EXEC, ROLE.FIN, ROLE.MKT, ROLE.ADM, ROLE.LEA, ROLE.AR, ROLE.COL],
  },

  // =========================================================================
  // Accounts Receivable
  // =========================================================================
  {
    type: "collapse",
    name: "Invoices",
    key: "invoices",
    icon: <Icon fontSize="small">receipt_long</Icon>,
    route: "/invoices",
    component: <Invoices />,
    sidenavGroup: "Accounts Receivable",
    // BUG #16: leasing_officer removed — backend IsFinanceViewer already blocked them;
    // sidenav now aligns (leasing never had meaningful access here)
    allowedRoles: [ROLE.EXEC, ROLE.FIN, ROLE.MKT, ROLE.ADM, ROLE.AR],
  },
  {
    type: "route",
    name: "Invoice Detail",
    key: "invoice-detail",
    route: "/invoices/:id",
    component: <InvoiceDetail />,
  },
  {
    type: "collapse",
    name: "Statement of Account",
    key: "soa",
    icon: <Icon fontSize="small">request_quote</Icon>,
    route: "/soa",
    component: <SoaPage />,
    sidenavGroup: "Accounts Receivable",
    // D12: leasing_officer KEEPS SOA access (IsARSOAReader on backend)
    allowedRoles: [ROLE.EXEC, ROLE.FIN, ROLE.MKT, ROLE.ADM, ROLE.LEA, ROLE.AR],
  },
  {
    type: "collapse",
    name: "Aging Dashboard",
    key: "aging",
    icon: <Icon fontSize="small">stacked_bar_chart</Icon>,
    route: "/aging",
    component: <AgingDashboard />,
    sidenavGroup: "Accounts Receivable",
    // BUG #16: leasing_officer removed — backend IsFinanceViewer already blocked them;
    // sidenav now aligns
    allowedRoles: [ROLE.EXEC, ROLE.FIN, ROLE.MKT, ROLE.ADM, ROLE.AR],
  },
  {
    type: "collapse",
    name: "Tenant Inquiry",
    key: "tenant-inquiry",
    icon: <Icon fontSize="small">manage_search</Icon>,
    route: "/tenant-inquiry",
    component: <TenantInquiry />,
    sidenavGroup: "Accounts Receivable",
    allowedRoles: [ROLE.EXEC, ROLE.FIN, ROLE.MKT, ROLE.ADM, ROLE.LEA, ROLE.AR],
  },
  // =========================================================================
  // Treasury (sidenavGroup: "Treasury" — Cash Accountability, Cash Expenses,
  // Remittances (formerly "Bank Reconciliation" — Task #122 rename); kept
  // here for file proximity to the AR entries they once shared a section
  // with, but they render under the Treasury header)
  // =========================================================================
  // Unit 22 — Cash Accountability (DEC-051)
  {
    type: "collapse",
    name: "Cash Accountability",
    key: "cash-accountability",
    icon: <Icon fontSize="small">balance</Icon>,
    route: "/cash-accountability",
    component: <CashAccountabilityPage />,
    sidenavGroup: "Treasury",
    // Per patch matrix: TOP_TIER + AR. ADM + LEA do NOT sign or manage close.
    allowedRoles: [ROLE.EXEC, ROLE.FIN, ROLE.MKT, ROLE.AR],
  },
  {
    // Monthly Close — reached from Cash Accountability; signerRole for badge metadata
    type: "route",
    name: "Monthly Close",
    key: "monthly-close",
    route: "/monthly-close/:id",
    component: <MonthlyClosePage />,
    signerRole: true,
  },
  // Unit 52 — Cash Expenses (batch-independent deduction approval workflow)
  {
    type: "collapse",
    name: "Cash Expenses",
    key: "cash-expenses",
    icon: <Icon fontSize="small">payments</Icon>,
    route: "/cash-expenses",
    component: <CashExpensesPage />,
    sidenavGroup: "Treasury",
    // All can view; Approve/Reject buttons are role-gated inside the page
    // (canApproveDeduction — EXEC/FIN/MKT only).
    allowedRoles: [ROLE.EXEC, ROLE.FIN, ROLE.MKT, ROLE.AR, ROLE.CSH],
  },
  {
    // Reached via "+ New Request" on the Cash Expenses page, not a top-level
    // sidenav entry (keeps sidenav lean per Unit 52 spec §7 Stage E).
    type: "route",
    name: "Request Cash Expense",
    key: "cash-expenses-new",
    route: "/cash-expenses/new",
    component: <RequestCashExpensePage />,
  },
  {
    type: "collapse",
    name: "Remittances",
    key: "bank-reconciliation",
    icon: <Icon fontSize="small">account_balance</Icon>,
    route: "/bank-reconciliation",
    component: <BankReconciliationPage />,
    sidenavGroup: "Treasury",
    // Leasing Officer removed (2026-11-07): the report API refuses it. Accounting Staff added.
    allowedRoles: [ROLE.EXEC, ROLE.FIN, ROLE.MKT, ROLE.ADM, ROLE.AR, ROLE.ACC],
  },

  // =========================================================================
  // Treasury
  // =========================================================================
  {
    type: "collapse",
    name: "Deposit Batches",
    key: "deposit-batches",
    icon: <Icon fontSize="small">savings</Icon>,
    route: "/deposit-batches",
    component: <DepositBatchListPage />,
    sidenavGroup: "Treasury",
    // Per patch matrix "Treasury · Bank Deposits": TOP_TIER + AR (👁) + CSH (✏)
    // Accounting Staff added (2026-11-07): view + confirm.
    allowedRoles: [ROLE.EXEC, ROLE.FIN, ROLE.MKT, ROLE.AR, ROLE.ACC, ROLE.CSH],
  },
  {
    // W-90 (MDU-093): the queue of deductions waiting for approval gets its menu entry (it had only its address).
    type: "collapse",
    name: "Deduction Approvals",
    key: "deduction-approval-queue",
    icon: <Icon fontSize="small">fact_check</Icon>,
    route: "/deposit-batches/deductions/pending",
    component: <DeductionApprovalQueue />,
    sidenavGroup: "Treasury",
    allowedRoles: [ROLE.EXEC, ROLE.FIN, ROLE.MKT],
  },
  {
    type: "route",
    name: "Deposit Batch Detail",
    key: "deposit-batch-detail",
    route: "/deposit-batches/:id",
    component: <DepositBatchDetailPage />,
  },
  {
    type: "route",
    name: "Create Deposit Batch",
    key: "deposit-batch-create",
    route: "/deposit-batches/new",
    component: <CreateDepositBatchPage />,
  },
  {
    type: "collapse",
    name: "End of Day Collections",
    key: "eod-collection",
    icon: <Icon fontSize="small">schedule</Icon>,
    route: "/eod-collection",
    component: <EodCashCountPage />,
    sidenavGroup: "Treasury",
    // Per patch matrix "Treasury · Cashier Intake": TOP_TIER + AR (👁) + CSH (✏)
    // Accounting Staff added (2026-11-07): view + approve. Collector is NOT added: the intake list
    // returns every collector's intakes (not own-only).
    allowedRoles: [ROLE.EXEC, ROLE.FIN, ROLE.MKT, ROLE.AR, ROLE.ACC, ROLE.CSH],
  },
  {
    type: "route",
    name: "Submit EOD Collection",
    key: "eod-collection-submit",
    route: "/eod-collection/:id/submit",
    component: <SubmitEodCountPage />,
  },
  {
    type: "route",
    name: "Cash Verification",
    key: "eod-collection-verify-cash",
    route: "/eod-collection/:id/verify-cash",
    component: <CashVerificationPage />,
  },
  {
    type: "route",
    name: "Post Payments",
    key: "eod-collection-post-payments",
    route: "/eod-collection/:id/post-payments",
    component: <PostPaymentsPage />,
  },
  {
    type: "route",
    name: "Cashier Intake Detail",
    key: "cashier-intake-detail",
    route: "/cashier-intake/:id",
    component: <CashierIntakeDetailPage />,
  },
  {
    type: "route",
    name: "Payment Detail",
    key: "payment-detail",
    route: "/payments/:id",
    component: <PaymentDetailPage />,
  },
  // Backwards-compat: old /eod-cash-count URLs redirect to new path
  {
    type: "route",
    name: "EOD Cash Count Legacy Redirect",
    key: "eod-cash-count-legacy",
    route: "/eod-cash-count",
    component: <Navigate to="/eod-collection" replace />,
  },
  {
    type: "route",
    name: "EOD Cash Count Submit Legacy Redirect",
    key: "eod-cash-count-submit-legacy",
    route: "/eod-cash-count/:id/submit",
    component: <Navigate to="/eod-collection" replace />,
  },
  {
    type: "collapse",
    name: "Daily Verification",
    key: "daily-verification",
    icon: <Icon fontSize="small">fact_check</Icon>,
    route: "/daily-verification",
    component: <DailyVerificationPage />,
    sidenavGroup: "Treasury",
    // Per patch matrix: TOP_TIER + AR (👁) — ADM + LEA + CSH excluded
    allowedRoles: [ROLE.EXEC, ROLE.FIN, ROLE.MKT, ROLE.AR],
  },

  // =========================================================================
  // Master Data
  // =========================================================================
  // Stalls moved to CRM section (F10 sidebar reorder — DEC-055 / F9).
  // Charge Types — Unit 16 / DEC-044. TOP_TIER edits; AR view-only (👁).
  // BUG #17: leasing_officer removed — Settings is top-tier + AR only (DEC-055).
  {
    type: "collapse",
    name: "Charge Types",
    key: "charge-types",
    icon: <Icon fontSize="small">price_change</Icon>,
    route: "/settings/charge-types",
    component: <ChargeTypeListPage />,
    sidenavGroup: "Master Data",
    allowedRoles: [ROLE.EXEC, ROLE.FIN, ROLE.MKT], // AR removed (2026-11-07): the page is top-tier only
  },
  {
    type: "route",
    name: "New Charge Type",
    key: "charge-types-new",
    route: "/settings/charge-types/new",
    component: <ChargeTypeCreatePage />,
  },
  {
    type: "route",
    name: "Charge Type Detail",
    key: "charge-types-detail",
    route: "/settings/charge-types/:id",
    component: <ChargeTypeDetailPage />,
  },
  // Expense Categories — TOP_TIER edits; AP view-only (👁 per matrix).
  {
    type: "collapse",
    name: "Expense Categories",
    key: "expense-categories",
    icon: <Icon fontSize="small">category</Icon>,
    route: "/settings/expense-categories",
    component: <ExpenseCategoryListPage />,
    sidenavGroup: "Master Data",
    allowedRoles: [ROLE.EXEC, ROLE.FIN, ROLE.MKT, ROLE.AP],
  },
  {
    type: "route",
    name: "New Expense Category",
    key: "expense-categories-new",
    route: "/settings/expense-categories/new",
    component: <ExpenseCategoryCreatePage />,
  },
  {
    type: "route",
    name: "Expense Category Detail",
    key: "expense-categories-detail",
    route: "/settings/expense-categories/:id",
    component: <ExpenseCategoryDetailPage />,
  },

  // =========================================================================
  // Reports
  // =========================================================================
  {
    type: "collapse",
    name: "Reports",
    key: "reports",
    icon: <Icon fontSize="small">assessment</Icon>,
    route: "/reports",
    component: <Reports />,
    sidenavGroup: "Reports",
    // Leasing removed (the page sends it away); Accounting Staff added (2026-11-07).
    allowedRoles: [ROLE.EXEC, ROLE.FIN, ROLE.MKT, ROLE.ADM, ROLE.AR, ROLE.ACC],
  },

  // =========================================================================
  // Admin (Top Tier only per patch matrix)
  // =========================================================================
  {
    type: "collapse",
    name: "Administration",
    key: "administration",
    icon: <Icon fontSize="small">admin_panel_settings</Icon>,
    route: "/administration",
    component: <Administration />,
    sidenavGroup: "Admin",
    // H13 / Lead decision 2026-09-23: reverses Task #121 for adding staff —
    // the Owner (executive) can add a single staff member to their own
    // market. finance_head + market_administrator + system_administrator
    // (Octal onboarding) keep access; the Onboard card stays platform-admin
    // only regardless (see canOnboard in utils/permissions.js).
    allowedRoles: [ROLE.EXEC, ROLE.FIN, ROLE.MKT, "system_administrator"],
  },
  {
    type: "collapse",
    name: "Subscription",
    key: "subscription",
    icon: <Icon fontSize="small">workspace_premium</Icon>,
    route: "/subscription",
    component: <Subscription />,
    sidenavGroup: "Admin",
    allowedRoles: TOP_TIER,
  },
  {
    type: "collapse",
    name: "Market Users",
    key: "settings-users",
    icon: <Icon fontSize="small">group</Icon>,
    route: "/settings/users",
    component: <MarketUsersPage />,
    sidenavGroup: "Admin",
    // BUG #13: top-tier can view who's in their market
    allowedRoles: [...TOP_TIER, "system_administrator"],
  },
  // F1.3 — Octal platform admin: cross-company subscription list (system_administrator only)
  {
    type: "collapse",
    name: "Octal Console",
    key: "octal-console",
    icon: <Icon fontSize="small">admin_panel_settings</Icon>,
    route: "/octal-console",
    component: <OctalConsole />,
    sidenavGroup: "Admin",
    allowedRoles: ["system_administrator"],
  },
  {
    type: "route",
    name: "Octal Console — Subscription Detail",
    key: "octal-console-detail",
    route: "/octal-console/subscription/:id",
    component: <OctalConsoleDetail />,
  },
  {
    type: "route",
    name: "Octal Console — Invoice Detail",
    key: "octal-console-invoice-detail",
    route: "/octal-console/invoice/:id",
    component: <OctalInvoiceDetail />,
  },
  {
    type: "collapse",
    name: "Subscription Plans",
    key: "octal-console-plans",
    icon: <Icon fontSize="small">price_change</Icon>,
    route: "/octal-console/plans",
    component: <SubscriptionPlans />,
    sidenavGroup: "Admin",
    allowedRoles: ["system_administrator"],
  },

  // =========================================================================
  // NOT IN SIDENAV — auth, profile, tenant portal (all type:"route")
  // =========================================================================
  // Profile → avatar/header dropdown per A3; route preserved for /profile URL
  {
    type: "route",
    name: "Profile",
    key: "profile",
    route: "/profile",
    component: <Profile />,
    allowedRoles: OPERATIONAL,
  },
  // F1.2 — Settings dropdown routes (not in sidebar)
  {
    type: "route",
    name: "Change Password",
    key: "change-password",
    route: "/profile/password",
    component: <ChangePassword />,
    allowedRoles: OPERATIONAL,
  },
  {
    type: "route",
    name: "Preferences",
    key: "preferences",
    route: "/preferences",
    component: <Preferences />,
    allowedRoles: OPERATIONAL,
  },
  {
    type: "route",
    name: "Help",
    key: "help",
    route: "/help",
    component: <Help />,
    allowedRoles: OPERATIONAL,
  },
  {
    type: "route",
    name: "Support",
    key: "support",
    route: "/support",
    component: <Support />,
    allowedRoles: OPERATIONAL,
  },
  {
    type: "route",
    name: "About",
    key: "about",
    route: "/about",
    component: <About />,
    allowedRoles: OPERATIONAL,
  },
  {
    type: "route",
    name: "Sign In",
    key: "sign-in",
    route: "/authentication/sign-in",
    component: <SignIn />,
  },
  // MDU-022: forced screen for a staff account still on its temporary password
  {
    type: "route",
    name: "Change Temporary Password",
    key: "change-temporary-password",
    route: "/authentication/change-temporary-password",
    component: <ChangeTemporaryPassword />,
  },
  // BUG-178: public sign-up is gone (accounts are created by authorised users); the old address goes to sign-in.
  {
    type: "route",
    name: "Sign Up (removed)",
    key: "sign-up-redirect",
    route: "/authentication/sign-up",
    component: <Navigate to="/authentication/sign-in" replace />,
  },
  {
    type: "route",
    name: "Forgot Password",
    key: "forgot-password",
    route: "/authentication/forgot-password",
    component: <ForgotPassword />,
  },
  {
    type: "route",
    name: "Password Reset Confirm",
    key: "password-reset-confirm",
    route: "/authentication/password-reset-confirm/:uidb64/:token",
    component: <PasswordResetConfirm />,
  },
  // D9 (Unit 15 DEC-042): legacy /tenant-portal → redirects to /tenant/login
  {
    type: "route",
    name: "Tenant Portal Legacy",
    key: "tenant-portal-legacy",
    route: "/tenant-portal",
    component: <TenantPortal />,
  },
  // D7 (Unit 15 DEC-042): JWT-authenticated tenant portal — /tenant/* prefix
  {
    type: "route",
    name: "Tenant Login",
    key: "tenant-login",
    route: "/tenant/login",
    component: <TenantLogin />,
  },
  {
    type: "route",
    name: "Tenant Change Password",
    key: "tenant-change-password",
    route: "/tenant/change-password",
    component: <TenantChangePassword />,
  },
  {
    type: "route",
    name: "Tenant Dashboard",
    key: "tenant-dashboard",
    route: "/tenant/dashboard",
    component: <TenantDashboard />,
  },
  {
    type: "route",
    name: "Tenant SOA",
    key: "tenant-soa",
    route: "/tenant/soa",
    component: <TenantSOA />,
  },
  {
    type: "route",
    name: "Tenant Payments",
    key: "tenant-payments",
    route: "/tenant/payments",
    component: <TenantPayments />,
  },
  {
    type: "route",
    name: "Tenant Document Upload",
    key: "tenant-documents",
    route: "/tenant/documents",
    component: <TenantDocumentUpload />,
  },
];

export default routes;
