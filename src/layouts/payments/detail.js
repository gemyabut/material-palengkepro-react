import { useState, useEffect, useCallback } from "react";
import { useParams, Navigate, Link } from "react-router-dom";
import PropTypes from "prop-types";
import { jwtDecode } from "jwt-decode";
import CircularProgress from "@mui/material/CircularProgress";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import TextField from "@mui/material/TextField";
import Paper from "@mui/material/Paper";
import Divider from "@mui/material/Divider";
import MDBox from "components/MDBox";
import MDTypography from "components/MDTypography";
import DashboardLayout from "examples/LayoutContainers/DashboardLayout";
import DashboardNavbar from "examples/Navbars/DashboardNavbar";
import Footer from "examples/Footer";
import PaymentStatusBadge from "components/PaymentStatusBadge";
import { canViewPayments, canCorrectFlaggedPayment, canFlagPayment } from "utils/permissions";
import { getPayment } from "api/payments";
import { correctPayment, unflagPayment } from "api/cashierIntakeReview";

const REASON_LABELS = {
  WRONG_TENANT: "Wrong Tenant",
  WRONG_CHARGE: "Wrong Charge Type",
  WRONG_AMOUNT: "Wrong Amount",
  FAKE_RECEIPT: "Suspected Fake Receipt",
  OTHER: "Other",
};

// The server's own text of a refusal (W-78: payments_not_cleared, a missing reason, a status that changed).
const serverText = (e, fallback) => {
  const d = e?.response?.data || {};
  return (
    d.reason?.[0] || d.non_field_errors?.[0] || d.status?.[0] || d.message || d.detail || fallback
  );
};

const peso = (v) =>
  `₱${Number(v ?? 0).toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

// W-77: in the receipt box a missing value is a dash, never ₱0.00 (the page's peso() would show ₱0.00 for it).
const money = (v) => {
  if (v === null || v === undefined || v === "" || Number.isNaN(Number(v))) return "—";
  return `₱${Number(v).toLocaleString("en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
};
const dash = (v) => (v === null || v === undefined || v === "" ? "—" : v);

// W-77: what a person typed as the receipt's total, what its payments add up to, and the difference.
// Never says the total was verified, complete or compared with the paper.
function ReceiptBox({ payment }) {
  if (!("receipt_check" in payment)) {
    return (
      <MDBox mt={3}>
        <Divider sx={{ mb: 2 }} />
        <Alert severity="warning" icon={false}>
          The receipt figures weren&apos;t sent by the server.
        </Alert>
      </MDBox>
    );
  }
  const rc = payment.receipt_check;
  if (rc === null || rc === undefined) return null;
  const hasRecord =
    (rc.entry !== null && rc.entry !== undefined) ||
    (rc.entered_total !== null && rc.entered_total !== undefined);
  const payments = Array.isArray(rc.payments) ? rc.payments : [];
  const methods = Array.isArray(rc.by_method) ? rc.by_method : [];
  const hasVoid = payments.some((p) => p.status === "VOID" || p.counted === false);
  const differs =
    hasRecord &&
    rc.difference !== null &&
    rc.difference !== undefined &&
    Number(rc.difference) !== 0;
  const e = rc.entry;
  return (
    <MDBox mt={3} data-testid="receipt-box">
      <Divider sx={{ mb: 2 }} />
      <MDTypography variant="subtitle2" fontWeight="medium" mb={1}>
        Receipt {dash(rc.receipt_type)} {dash(rc.receipt_number)}
      </MDTypography>
      {hasRecord ? (
        <>
          <MDBox display="flex" justifyContent="space-between" py={0.5}>
            <MDTypography variant="body2" color="secondary">
              Total entered by a person
            </MDTypography>
            <MDTypography variant="body2">{money(rc.entered_total)}</MDTypography>
          </MDBox>
          <MDBox display="flex" justifyContent="space-between" py={0.5}>
            <MDTypography variant="body2" color="secondary">
              Sum of the payments
            </MDTypography>
            <MDTypography variant="body2">{money(rc.sum_of_payments)}</MDTypography>
          </MDBox>
          <MDBox display="flex" justifyContent="space-between" py={0.5}>
            <MDTypography variant="body2" color="secondary">
              Difference
            </MDTypography>
            <MDTypography
              variant="body2"
              fontWeight="medium"
              sx={differs ? { color: "error.main" } : undefined}
              data-testid="receipt-difference"
            >
              {money(rc.difference)}
            </MDTypography>
          </MDBox>
          <MDTypography variant="caption" color="secondary" display="block" mt={0.5}>
            Typed by a person from the paper receipt. PalengkePro didn&apos;t check it against the
            paper.
          </MDTypography>
        </>
      ) : (
        <>
          <MDBox display="flex" justifyContent="space-between" py={0.5}>
            <MDTypography variant="body2" color="secondary">
              Sum of the payments
            </MDTypography>
            <MDTypography variant="body2">{money(rc.sum_of_payments)}</MDTypography>
          </MDBox>
          <MDTypography variant="caption" color="secondary" display="block" mt={0.5}>
            No receipt total is stored.
          </MDTypography>
        </>
      )}
      {methods.map((m) => (
        <MDBox key={m.method} display="flex" justifyContent="space-between" py={0.25}>
          <MDTypography variant="body2" color="secondary">
            {dash(m.label || m.method)}
          </MDTypography>
          <MDTypography variant="body2">{money(m.sum)}</MDTypography>
        </MDBox>
      ))}
      {payments.length > 0 && (
        <MDBox mt={1.5}>
          {payments.map((p) => (
            <MDBox key={p.id} display="flex" justifyContent="space-between" gap={2} py={0.25}>
              <MDTypography variant="body2">
                <Link to={`/payments/${p.id}`}>{dash(p.code)}</Link> &middot; {dash(p.lease_code)}{" "}
                &middot; {dash(p.stall_number)} &middot; {dash(p.month)} &middot; {dash(p.method)}{" "}
                &middot; {dash(p.status)}
                {(p.status === "VOID" || p.counted === false) && " · Voided, not counted"}
              </MDTypography>
              <MDTypography variant="body2">{money(p.amount)}</MDTypography>
            </MDBox>
          ))}
        </MDBox>
      )}
      {hasVoid && (
        <Alert severity="warning" icon={false} sx={{ mt: 1.5 }}>
          This receipt has a voided payment. Treasury must check it.
        </Alert>
      )}
      {hasRecord && e && (
        <MDTypography variant="caption" color="secondary" display="block" mt={1}>
          Entered by {dash(e.entered_by)} on{" "}
          {e.entered_at ? new Date(e.entered_at).toLocaleString() : "—"}, upload {dash(e.upload_id)}{" "}
          ({dash(e.upload_filename)}), {dash(e.entered_how)}
          {e.earlier_payment_codes ? `. Earlier parts: ${e.earlier_payment_codes}` : ""}
        </MDTypography>
      )}
    </MDBox>
  );
}

ReceiptBox.propTypes = { payment: PropTypes.object.isRequired };

function getRole() {
  const t = localStorage.getItem("access_token") || sessionStorage.getItem("access_token");
  try {
    return (jwtDecode(t).role || "").toLowerCase();
  } catch {
    return "";
  }
}

// Unit 21.5 F1b-4: minimal payment detail page — status badge, flag reason
// display, and the Correct form for A/R. AuditLog correction history is
// deferred (follow-up item, not built here — see F1b-4 dispatch notes).
export default function PaymentDetailPage() {
  const role = getRole();
  const { id } = useParams();

  const [payment, setPayment] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [leaseId, setLeaseId] = useState("");
  const [amount, setAmount] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [correctError, setCorrectError] = useState(null);
  const [correctSuccess, setCorrectSuccess] = useState(false);
  const [checkReason, setCheckReason] = useState("");
  const [checking, setChecking] = useState(false);
  const [checkError, setCheckError] = useState(null);
  const [checkSuccess, setCheckSuccess] = useState(false);

  const refetch = useCallback(() => {
    return getPayment(id)
      .then((p) => {
        setPayment(p);
        setError(null);
      })
      .catch(() => {
        // W-77: a failed load shows the error text and no figures, also not the old ones.
        setPayment(null);
        setError("Could not load this payment.");
      });
  }, [id]);

  useEffect(() => {
    setLoading(true);
    refetch().finally(() => setLoading(false));
  }, [refetch]);

  if (!canViewPayments(role)) return <Navigate to="/dashboard" replace />;

  const handleCorrect = async () => {
    setSubmitting(true);
    setCorrectError(null);
    setCorrectSuccess(false);
    const payload = {};
    if (leaseId.trim()) payload.lease_id = leaseId.trim();
    if (amount.trim()) payload.amount = amount.trim();
    try {
      await correctPayment(id, payload);
      // The short answer has no charge lines: load the payment again.
      await refetch();
      setLeaseId("");
      setAmount("");
      setCorrectSuccess(true);
    } catch (e) {
      setCorrectError(serverText(e, "Could not correct payment."));
    } finally {
      setSubmitting(false);
    }
  };

  // W-78: A/R's step "Checked, this payment is right" (FLAGGED needs a reason; UNDER_REVIEW takes an optional one).
  const handleChecked = async () => {
    setChecking(true);
    setCheckError(null);
    setCheckSuccess(false);
    try {
      await unflagPayment(id, checkReason.trim());
      await refetch();
      setCheckReason("");
      setCheckSuccess(true);
    } catch (e) {
      setCheckError(serverText(e, "Could not save this step."));
    } finally {
      setChecking(false);
    }
  };

  return (
    <DashboardLayout>
      <DashboardNavbar />
      <MDBox py={3}>
        {loading && <CircularProgress size={24} />}

        {!loading && error && (
          <Alert severity="error" icon={false}>
            {error}
          </Alert>
        )}

        {!loading && payment && (
          <Paper variant="outlined" sx={{ p: 3, maxWidth: 640 }}>
            <MDBox display="flex" justifyContent="space-between" alignItems="center" mb={2}>
              <MDTypography variant="h5">Payment {payment.payment_code || `#${payment.id}`}</MDTypography>
              <PaymentStatusBadge status={payment.status} />
            </MDBox>

            <MDTypography variant="body2" color="secondary">
              {payment.tenant_name || "—"} &middot; {payment.stall_number || "—"} &middot;{" "}
              {payment.payment_type}
            </MDTypography>
            <MDTypography variant="h6" mt={1}>
              {peso(payment.amount)}
            </MDTypography>
            <MDTypography variant="body2" color="secondary">
              Receipt: {payment.receipt_type}-{payment.receipt_number || "—"}
            </MDTypography>

            {/* Tier 1.5 H6 — charge-type breakdown, when this payment was split. */}
            {Array.isArray(payment.lines) && payment.lines.length > 0 && (
              <MDBox mt={2}>
                <Divider sx={{ mb: 1.5 }} />
                <MDTypography variant="subtitle2" fontWeight="medium" mb={1}>
                  Charge Breakdown
                </MDTypography>
                {payment.lines.map((line, idx) => (
                  <MDBox
                    key={`${line.charge_type}-${idx}`}
                    display="flex"
                    justifyContent="space-between"
                    py={0.5}
                  >
                    <MDTypography variant="body2" color="secondary">
                      {line.charge_type_display || line.charge_type}
                    </MDTypography>
                    <MDTypography variant="body2">{peso(line.amount)}</MDTypography>
                  </MDBox>
                ))}
              </MDBox>
            )}

            <ReceiptBox payment={payment} />

            {canFlagPayment(role) && ["FLAGGED", "UNDER_REVIEW"].includes(payment.status) && (
              <MDBox mt={3}>
                <Divider sx={{ mb: 2 }} />
                <MDTypography variant="subtitle2" fontWeight="medium" mb={0.5}>
                  Is this payment right?
                </MDTypography>
                <MDTypography variant="body2" color="secondary" mb={1.5}>
                  Use this only when it is right as it is. A wrong amount, lease or split must be
                  corrected.
                </MDTypography>
                <MDBox display="flex" gap={2} flexWrap="wrap" alignItems="flex-start">
                  <TextField
                    label="Reason"
                    size="small"
                    required={payment.status === "FLAGGED"}
                    value={checkReason}
                    onChange={(e) => setCheckReason(e.target.value)}
                    inputProps={{ maxLength: 500 }}
                  />
                  <Button
                    variant="contained"
                    color="success"
                    disabled={checking || (payment.status === "FLAGGED" && !checkReason.trim())}
                    onClick={handleChecked}
                  >
                    {checking ? "Saving…" : "Checked, this payment is right"}
                  </Button>
                </MDBox>
                {checkError && (
                  <Alert severity="error" sx={{ mt: 1.5 }} icon={false}>
                    {checkError}
                  </Alert>
                )}
                {checkSuccess && (
                  <Alert severity="success" sx={{ mt: 1.5 }} icon={false}>
                    Saved. The payment is APPROVED.
                  </Alert>
                )}
              </MDBox>
            )}

            {payment.status === "FLAGGED" && (
              <MDBox mt={3}>
                <Divider sx={{ mb: 2 }} />
                <Alert severity="error" icon={false} sx={{ mb: 2 }}>
                  <MDTypography variant="subtitle2" fontWeight="medium">
                    {REASON_LABELS[payment.ar_flag_reason] || payment.ar_flag_reason}
                  </MDTypography>
                  {payment.ar_flag_note && (
                    <MDTypography variant="body2">{payment.ar_flag_note}</MDTypography>
                  )}
                  <MDTypography variant="caption" color="secondary" display="block" mt={1}>
                    Flagged by {payment.ar_flagged_by_username || "—"} on{" "}
                    {payment.ar_flagged_at ? new Date(payment.ar_flagged_at).toLocaleString() : "—"}
                  </MDTypography>
                </Alert>

                {canCorrectFlaggedPayment(role) && (
                  <MDBox>
                    <MDTypography variant="subtitle2" fontWeight="medium" mb={1}>
                      Correct Payment
                    </MDTypography>
                    <MDBox display="flex" gap={2} flexWrap="wrap" alignItems="flex-start">
                      <TextField
                        label="New Lease ID"
                        size="small"
                        value={leaseId}
                        onChange={(e) => setLeaseId(e.target.value)}
                      />
                      <TextField
                        label="New Amount"
                        size="small"
                        type="number"
                        value={amount}
                        onChange={(e) => setAmount(e.target.value)}
                      />
                      <Button
                        variant="contained"
                        color="warning"
                        disabled={submitting || (!leaseId.trim() && !amount.trim())}
                        onClick={handleCorrect}
                      >
                        {submitting ? "Correcting…" : "Correct"}
                      </Button>
                    </MDBox>
                    {correctError && (
                      <Alert severity="error" sx={{ mt: 1.5 }} icon={false}>
                        {correctError}
                      </Alert>
                    )}
                    {correctSuccess && (
                      <Alert severity="success" sx={{ mt: 1.5 }} icon={false}>
                        Payment corrected and returned to APPROVED.
                      </Alert>
                    )}
                  </MDBox>
                )}
              </MDBox>
            )}
          </Paper>
        )}
      </MDBox>
      <Footer />
    </DashboardLayout>
  );
}
