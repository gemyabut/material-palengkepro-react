import React, { useState, useEffect } from "react";
import {
  Alert,
  Box,
  Button,
  Checkbox,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  Grid,
  MenuItem,
  Select,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
} from "@mui/material";
import PropTypes from "prop-types";
import { advancesList, advancesConfirm } from "api/payments";
import { getMarket } from "api/markets";

// W-86 (MDU-066, D253): "Use advances". The list comes first and writes nothing; the confirm sends the list's check, so a
// list that changed in between is refused by the server (409) and shown again, new.
const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const currentMonth = () => new Date().getMonth() + 1;
const currentYear = () => new Date().getFullYear();
const yearOptions = () => {
  const y = currentYear();
  return [y - 2, y - 1, y, y + 1, y + 2];
};

const peso = (text) =>
  `₱${Number(text).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const parseError = (err) => {
  const data = err?.response?.data;
  if (!data) return "Unexpected error — check network connection.";
  if (typeof data === "string") return data;
  if (data.error) return data.error;
  const msgs = Object.entries(data)
    .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(", ") : v}`)
    .join("; ");
  return msgs || "Unknown error.";
};

export default function AdvancesDialog({ open, onClose, onSuccess, marketId }) {
  const [month, setMonth] = useState(currentMonth);
  const [year, setYear] = useState(currentYear);
  const [marketCode, setMarketCode] = useState("");
  const [marketName, setMarketName] = useState("");
  const [loading, setLoading] = useState(false);
  const [list, setList] = useState(null); // { rows, totals, check }
  const [checked, setChecked] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!marketId) return;
    getMarket(marketId)
      .then((m) => {
        setMarketCode(m.code || "");
        setMarketName(m.name || "");
      })
      .catch(() => setMarketCode(""));
  }, [marketId]);

  const monthText = `${year}-${String(month).padStart(2, "0")}`;
  const monthLabel = `${MONTH_NAMES[month - 1]} ${year}`;

  const clear = () => {
    setList(null);
    setChecked(false);
    setError(null);
  };

  const handleClose = () => {
    setMonth(currentMonth());
    setYear(currentYear());
    clear();
    setLoading(false);
    onClose();
  };

  const showList = async () => {
    setError(null);
    setList(null);
    setChecked(false);
    setLoading(true);
    try {
      setList(await advancesList({ market_code: marketCode, month: monthText }));
    } catch (err) {
      setError(parseError(err));
    } finally {
      setLoading(false);
    }
  };

  const confirm = async () => {
    setError(null);
    setLoading(true);
    try {
      const saved = await advancesConfirm({
        market_code: marketCode,
        month: monthText,
        check: list.check,
      });
      handleClose();
      if (onSuccess) onSuccess(saved.totals);
    } catch (err) {
      const text = parseError(err);
      setChecked(false);
      if (err?.response?.status === 409) {
        // The bills or payments changed: the server's text, and the new list, without the tick.
        try {
          setList(await advancesList({ market_code: marketCode, month: monthText }));
        } catch (again) {
          setList(null);
        }
      }
      setError(text);
    } finally {
      setLoading(false);
    }
  };

  const rows = list?.rows || [];
  const empty = list !== null && rows.length === 0;
  const marketLabel = marketName ? `${marketName} (${marketCode})` : marketCode;

  return (
    <Dialog open={open} onClose={handleClose} fullWidth maxWidth="lg">
      <DialogTitle>
        Use advances
        {marketLabel ? (
          <Typography variant="body2" color="text.secondary" component="span" sx={{ ml: 1 }}>
            {`— ${marketLabel}`}
          </Typography>
        ) : null}
      </DialogTitle>

      <DialogContent>
        <Grid container spacing={2} sx={{ mt: 0.5 }}>
          <Grid item xs={12} sm={6}>
            <Select
              value={month}
              onChange={(e) => {
                setMonth(e.target.value);
                clear();
              }}
              fullWidth
              disabled={loading}
              displayEmpty
              renderValue={(v) => `Bills up to: ${MONTH_NAMES[v - 1]}`}
            >
              {MONTH_NAMES.map((name, i) => (
                <MenuItem key={name} value={i + 1}>
                  {name}
                </MenuItem>
              ))}
            </Select>
          </Grid>
          <Grid item xs={12} sm={6}>
            <Select
              value={year}
              onChange={(e) => {
                setYear(e.target.value);
                clear();
              }}
              fullWidth
              disabled={loading}
              displayEmpty
              renderValue={(v) => `Year: ${v}`}
            >
              {yearOptions().map((y) => (
                <MenuItem key={y} value={y}>
                  {y}
                </MenuItem>
              ))}
            </Select>
          </Grid>
        </Grid>

        {loading && (
          <Box display="flex" justifyContent="center" mt={2}>
            <CircularProgress size={28} />
          </Box>
        )}

        {error && (
          <Alert severity="error" sx={{ mt: 2 }}>
            {error}
          </Alert>
        )}

        {empty && !loading && (
          <Alert severity="info" sx={{ mt: 2 }}>
            {`No advance can pay a bill up to ${monthLabel}.`}
          </Alert>
        )}

        {rows.length > 0 && (
          <Box mt={2}>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Payment date</TableCell>
                  <TableCell>Receipt</TableCell>
                  <TableCell>Tenant</TableCell>
                  <TableCell>Stall</TableCell>
                  <TableCell>Lease</TableCell>
                  <TableCell align="right">Advance</TableCell>
                  <TableCell>Bill month</TableCell>
                  <TableCell>Charge</TableCell>
                  <TableCell align="right">Unpaid</TableCell>
                  <TableCell align="right">Amount to use</TableCell>
                  <TableCell align="right">Left of the advance</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {rows.map((r) => {
                  const key = `${r.payment_id}-${r.invoice}-${r.charge}`;
                  return (
                    <React.Fragment key={key}>
                      <TableRow>
                        <TableCell>{r.payment_date}</TableCell>
                        <TableCell>{r.receipt}</TableCell>
                        <TableCell>{r.tenant}</TableCell>
                        <TableCell>{r.stall}</TableCell>
                        <TableCell>{r.lease_code}</TableCell>
                        <TableCell align="right">{peso(r.advance_before)}</TableCell>
                        <TableCell>{r.bill_month}</TableCell>
                        <TableCell>{r.charge}</TableCell>
                        <TableCell align="right">{peso(r.unpaid_before)}</TableCell>
                        <TableCell align="right">{peso(r.amount)}</TableCell>
                        <TableCell align="right">{peso(r.advance_after)}</TableCell>
                      </TableRow>
                      {r.ledger_note ? (
                        <TableRow>
                          <TableCell colSpan={11}>
                            <Typography variant="caption" color="text.secondary">
                              {r.ledger_note}
                            </Typography>
                          </TableCell>
                        </TableRow>
                      ) : null}
                    </React.Fragment>
                  );
                })}
              </TableBody>
            </Table>
            <Typography variant="subtitle2" sx={{ mt: 2 }} data-testid="advances-totals">
              {`${list.totals.tenants} tenants, ${peso(list.totals.amount)}`}
            </Typography>
            <FormControlLabel
              sx={{ display: "block", mt: 1 }}
              control={
                <Checkbox
                  checked={checked}
                  onChange={(e) => setChecked(e.target.checked)}
                  disabled={loading}
                />
              }
              label="I have checked the bills of this month"
            />
          </Box>
        )}
      </DialogContent>

      <DialogActions>
        <Button onClick={handleClose} color="secondary" disabled={loading}>
          Cancel
        </Button>
        <Button
          onClick={showList}
          variant="outlined"
          color="primary"
          disabled={loading || !marketCode}
        >
          Show list
        </Button>
        <Button
          onClick={confirm}
          variant="contained"
          color="primary"
          disabled={loading || rows.length === 0 || !checked}
        >
          Use advances
        </Button>
      </DialogActions>
    </Dialog>
  );
}

AdvancesDialog.propTypes = {
  open: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  onSuccess: PropTypes.func,
  marketId: PropTypes.number,
};
