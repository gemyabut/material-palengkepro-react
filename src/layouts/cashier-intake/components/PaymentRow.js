import PropTypes from "prop-types";
import { Link, useNavigate } from "react-router-dom";
import TableRow from "@mui/material/TableRow";
import TableCell from "@mui/material/TableCell";
import Button from "@mui/material/Button";
import PaymentStatusBadge from "components/PaymentStatusBadge";
import { canFlagPayment, canCorrectFlaggedPayment, canViewPayments } from "utils/permissions";
import AppliedToCell from "layouts/eod-collection/components/AppliedToCell";

const peso = (v) =>
  `₱${Number(v ?? 0).toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const FLAGGABLE_STATUSES = ["DRAFT", "UNDER_REVIEW", "APPROVED"];

const receiptLabel = (p) =>
  (p.receipt_number || "").trim()
    ? `${p.receipt_type}-${p.receipt_number}`
    : p.payment_code || `#${p.id}`;

export default function PaymentRow({ payment, role, onFlag }) {
  const navigate = useNavigate();

  const showFlagButton = canFlagPayment(role) && FLAGGABLE_STATUSES.includes(payment.status);
  const showCorrectButton = canCorrectFlaggedPayment(role) && payment.status === "FLAGGED";

  return (
    <TableRow>
      <TableCell>{payment.tenant_name || "—"}</TableCell>
      <TableCell>{payment.tenant_code || "—"}</TableCell>
      <TableCell>{payment.lease_code || "—"}</TableCell>
      <TableCell>{payment.stall_number || "—"}</TableCell>
      <TableCell>{payment.payment_type}</TableCell>
      <TableCell align="right">{peso(payment.amount)}</TableCell>
      <TableCell>
        {/* W-78: the receipt (or the code, when there is no number) opens the payment, for roles that may see it */}
        {canViewPayments(role) ? (
          <Link to={`/payments/${payment.id}`}>{receiptLabel(payment)}</Link>
        ) : (
          <>
            {payment.receipt_type}-{payment.receipt_number || "—"}
          </>
        )}
      </TableCell>
      <TableCell>
        <AppliedToCell payment={payment} />
      </TableCell>
      <TableCell>
        <PaymentStatusBadge status={payment.status} />
      </TableCell>
      <TableCell>
        {showFlagButton && (
          <Button size="small" color="error" onClick={() => onFlag(payment)}>
            Flag
          </Button>
        )}
        {showCorrectButton && (
          <Button size="small" color="warning" onClick={() => navigate(`/payments/${payment.id}`)}>
            Correct
          </Button>
        )}
      </TableCell>
    </TableRow>
  );
}

PaymentRow.propTypes = {
  payment: PropTypes.object,
  role: PropTypes.string,
  onFlag: PropTypes.func,
};
