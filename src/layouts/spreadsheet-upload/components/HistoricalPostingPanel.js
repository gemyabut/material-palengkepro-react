import { useState } from "react";
import PropTypes from "prop-types";
import {
  Alert,
  Button,
  Card,
  CardContent,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
} from "@mui/material";
import MDBox from "components/MDBox";
import MDTypography from "components/MDTypography";
import { confirmHistoricalPosting, previewHistoricalPosting } from "api/csvImport";
import { pesoText } from "./ReviewScreen";

// BUG-151 Part 1 (D151-2, D151-4): the roles that may post historical collections. The server decides; this only
// hides the option for everyone else.
export const HISTORICAL_ROLES = [
  "accounts_receivable",
  "finance_head",
  "executive",
  "market_administrator",
];

export function canPostHistorical(role) {
  return HISTORICAL_ROLES.includes((role || "").toLowerCase());
}

const errorText = (err) =>
  err?.response?.data?.error || err?.message || "Something went wrong. Nothing was posted.";

// "Post historical collections": preview the DRAFT payments of the market inside its historical window (count, total
// and each payment), then Confirm. The preview posts nothing.
function HistoricalPostingPanel({ marketCode }) {
  const [preview, setPreview] = useState(null);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const run = async (call, onDone) => {
    setBusy(true);
    setError(null);
    try {
      onDone(await call(marketCode));
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  const handlePreview = () =>
    run(previewHistoricalPosting, (data) => {
      setResult(null);
      setPreview(data);
    });

  const handleConfirm = () =>
    run(confirmHistoricalPosting, (data) => {
      setPreview(null);
      setResult(data);
    });

  return (
    <Card sx={{ mb: 3 }} data-testid="historical-panel">
      <CardContent>
        <MDTypography variant="h6" mb={1}>
          Post historical collections
        </MDTypography>
        <MDTypography variant="caption" color="text" display="block" mb={1}>
          Posts the draft payments already uploaded for this market, dated inside its historical
          window, in date order. Preview first; nothing is posted until you confirm.
        </MDTypography>

        {error && (
          <Alert severity="error" sx={{ mb: 1 }}>
            {error}
          </Alert>
        )}
        {result && (
          <Alert severity="success" sx={{ mb: 1 }} data-testid="historical-result">
            Posted {result.count} payment(s), total {pesoText(result.total)}.
          </Alert>
        )}

        {preview && (
          <MDBox mb={1} data-testid="historical-preview">
            <MDTypography variant="button" color="text" display="block">
              {preview.count} payment(s) to post, total <strong>{pesoText(preview.total)}</strong>{" "}
              (window {preview.window[0]} to {preview.window[1]})
            </MDTypography>
            {preview.count > 0 && (
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Date</TableCell>
                    <TableCell>Tenant</TableCell>
                    <TableCell>Receipt</TableCell>
                    <TableCell align="right">Amount</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {preview.payments.map((p) => (
                    <TableRow key={p.id}>
                      <TableCell>{p.payment_date}</TableCell>
                      <TableCell>{p.tenant}</TableCell>
                      <TableCell>{p.receipt}</TableCell>
                      <TableCell align="right">{pesoText(p.amount)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </MDBox>
        )}

        <Stack direction="row" spacing={2}>
          <Button
            variant="outlined"
            onClick={handlePreview}
            disabled={busy || !marketCode}
            aria-label="Preview payments to post"
          >
            Preview payments to post
          </Button>
          {preview && preview.count > 0 && (
            <Button variant="contained" color="success" onClick={handleConfirm} disabled={busy}>
              Confirm and post
            </Button>
          )}
        </Stack>
      </CardContent>
    </Card>
  );
}

HistoricalPostingPanel.propTypes = { marketCode: PropTypes.string };
HistoricalPostingPanel.defaultProps = { marketCode: "" };

export default HistoricalPostingPanel;
