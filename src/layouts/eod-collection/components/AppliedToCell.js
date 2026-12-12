import PropTypes from "prop-types";
import MDBox from "components/MDBox";
import MDTypography from "components/MDTypography";

const peso = (v) =>
  `₱${Number(v ?? 0).toLocaleString("en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

// W-39 (D218): what a payment was applied to. POSTED: the real applications. VOID: nothing. Any other
// status: the plan (invoice_preview), marked "Preview", because nothing is applied yet.
export default function AppliedToCell({ payment }) {
  if (payment.status === "VOID") return "—";
  const posted = payment.status === "POSTED";
  const lines = (posted ? payment.applied_to : payment.invoice_preview) || [];
  if (lines.length === 0) return "—";
  return (
    <MDBox>
      {!posted && (
        <MDTypography variant="caption" color="secondary" display="block">
          Preview
        </MDTypography>
      )}
      {lines.map((l, i) => (
        <MDTypography key={i} variant="body2" display="block">
          {l.invoice_number} ({l.charge_type || "—"}) {peso(l.amount_applied)}
        </MDTypography>
      ))}
    </MDBox>
  );
}

AppliedToCell.propTypes = {
  payment: PropTypes.object,
};
