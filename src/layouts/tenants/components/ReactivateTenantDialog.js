import { useState } from "react";
import PropTypes from "prop-types";
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Typography,
} from "@mui/material";
import { reactivateTenant } from "../api/tenants";

// BUG-157: confirm before a tenant is moved back from Inactive to Active (same shape as the
// Stalls screen's Reactivate dialog). Cancel sends nothing; Confirm calls the reactivate
// endpoint, then onReactivated(tenant) or onError(err).
export default function ReactivateTenantDialog({ tenant, onClose, onReactivated, onError }) {
  const [busy, setBusy] = useState(false);

  const confirm = async () => {
    if (!tenant || busy) return;
    setBusy(true);
    try {
      await reactivateTenant(tenant.id);
      onReactivated?.(tenant);
    } catch (err) {
      onError?.(err);
    } finally {
      setBusy(false);
      onClose?.();
    }
  };

  return (
    <Dialog open={Boolean(tenant)} onClose={() => onClose?.()}>
      <DialogTitle>Reactivate tenant?</DialogTitle>
      <DialogContent>
        <Typography variant="body2">
          Reactivate {tenant?.full_name || "this tenant"}? This moves the tenant back to Active.
        </Typography>
      </DialogContent>
      <DialogActions>
        <Button onClick={() => onClose?.()}>Cancel</Button>
        <Button color="success" onClick={confirm} disabled={busy}>
          Reactivate
        </Button>
      </DialogActions>
    </Dialog>
  );
}

ReactivateTenantDialog.propTypes = {
  tenant: PropTypes.shape({
    id: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
    full_name: PropTypes.string,
  }),
  onClose: PropTypes.func,
  onReactivated: PropTypes.func,
  onError: PropTypes.func,
};
ReactivateTenantDialog.defaultProps = { tenant: null };
