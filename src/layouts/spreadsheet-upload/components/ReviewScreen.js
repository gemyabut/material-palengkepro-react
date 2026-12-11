import PropTypes from "prop-types";
import {
  Alert,
  Button,
  Card,
  CardContent,
  Chip,
  FormControl,
  InputLabel,
  MenuItem,
  Select,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import MDBox from "components/MDBox";
import MDTypography from "components/MDTypography";

// Unit 51 Stage F — friendly labels for every domain the inspect endpoint can
// resolve a sheet to. Kept here (not DomainPicker, which is deleted) since
// ReviewScreen is now the only consumer of "what do we call this domain".
export const SHEET_DOMAIN_LABELS = {
  tenant: "Tenant",
  stall: "Stall",
  lease: "Lease",
  payment: "Payment",
  collection_summary: "Collection Summary",
  receipt_issue: "Receipt Issue",
  receipt_book: "Receipt Book",
  deposit_slip: "Deposit Slip",
  cashier_intake: "Cashier Intake",
  remittance_batch: "Remittance Batch",
  opening_balance: "Opening Balance",
  expense: "Expense / Cash Deduction",
  leaseholder_rights: "Leaseholder Rights",
};

const ACTION_OPTIONS = [
  { value: "upsert", label: "Upsert — create or update (default)" },
  { value: "create", label: "Create — insert new only; error on duplicate" },
  { value: "skip-existing", label: "Skip existing — insert new; skip duplicates" },
  { value: "skip", label: "Skip this sheet entirely" },
];

// BUG-162 (D162-2, D9): the money of a sheet, as the server totals it (only the money uploads have one).
export function pesoText(value) {
  const n = Number(value);
  if (value === null || value === undefined || value === "" || Number.isNaN(n)) return "";
  return `₱${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function FileDetails({ fileName, sheets, market, uploader, checkedAt }) {
  const types = sheets.map((s) => SHEET_DOMAIN_LABELS[s.domain] || s.domain).join(", ");
  const rows = [
    ["File", fileName],
    ["Upload type", types],
    ["Market", market ? `${market.name} (${market.code})` : ""],
    ["Uploaded by", uploader],
    ["Checked on", checkedAt ? checkedAt.toLocaleString() : ""],
  ].filter(([, value]) => value);
  if (!rows.length) return null;
  return (
    <MDBox mb={2} data-testid="file-details">
      {rows.map(([label, value]) => (
        <MDBox key={label} display="flex" gap={1}>
          <MDTypography variant="caption" color="secondary" sx={{ minWidth: 110 }}>
            {label}
          </MDTypography>
          <MDTypography variant="caption" fontWeight="medium">
            {value}
          </MDTypography>
        </MDBox>
      ))}
    </MDBox>
  );
}

FileDetails.propTypes = {
  fileName: PropTypes.string,
  sheets: PropTypes.array.isRequired, // eslint-disable-line react/forbid-prop-types
  market: PropTypes.shape({ code: PropTypes.string, name: PropTypes.string }),
  uploader: PropTypes.string,
  checkedAt: PropTypes.instanceOf(Date),
};
FileDetails.defaultProps = { fileName: "", market: null, uploader: "", checkedAt: null };

// BUG-162 part C (D12): what an update row would change in an existing tenant, old → new. Nothing is saved yet.
export function TenantChanges({ sheet }) {
  const lines = [];
  sheet.changes.forEach((item) => {
    item.changes.forEach((c) => {
      lines.push({ key: `${item.row}-${c.field}`, row: item.row, tenant: item.tenant, ...c });
    });
  });
  return (
    <MDBox mt={1.5} data-testid="tenant-changes">
      <MDTypography variant="caption" fontWeight="bold">
        Changes to existing tenants (old → new){sheet.changes_cut ? " — the first ones only" : ""}
      </MDTypography>
      <Table size="small">
        <TableHead>
          <TableRow>
            <TableCell>Row</TableCell>
            <TableCell>Tenant</TableCell>
            <TableCell>Field</TableCell>
            <TableCell>Old → New</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {lines.map((l) => (
            <TableRow key={l.key}>
              <TableCell>{l.row}</TableCell>
              <TableCell>{l.tenant}</TableCell>
              <TableCell>{l.field}</TableCell>
              <TableCell>
                {l.old || "(blank)"} → {l.new}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </MDBox>
  );
}

TenantChanges.propTypes = {
  sheet: PropTypes.object.isRequired, // eslint-disable-line react/forbid-prop-types
};

function SheetCard({ sheet, action, onActionChange, attachment, onAttachmentChange }) {
  const total = sheet.total || 0;
  const valid = sheet.valid || 0;
  const rate = total ? Math.round((valid / total) * 1000) / 10 : 0;
  const gateMet = rate >= 95;
  const isSkipped = action === "skip";

  return (
    <Card sx={{ mb: 2, opacity: isSkipped ? 0.6 : 1 }}>
      <CardContent>
        <Stack direction="row" justifyContent="space-between" alignItems="center" mb={1}>
          <MDTypography variant="h6">{SHEET_DOMAIN_LABELS[sheet.domain] || sheet.domain}</MDTypography>
          <Chip
            size="small"
            label={isSkipped ? "SKIPPED" : gateMet ? "PASS ≥95%" : "BELOW GATE"}
            color={isSkipped ? "default" : gateMet ? "success" : "error"}
          />
        </Stack>

        <MDTypography variant="button" color="text" data-testid="sheet-summary">
          Total rows: {total} &middot; Fine: {valid} &middot; Warnings:{" "}
          {sheet.warnings?.length || 0} &middot; Errors: {sheet.rejected || 0}
        </MDTypography>
        {sheet.total_amount !== undefined && sheet.total_amount !== null && (
          <MDTypography variant="button" color="text" display="block" data-testid="sheet-total">
            Total amount: <strong>{pesoText(sheet.total_amount)}</strong>
          </MDTypography>
        )}

        {sheet.new_rows !== undefined && (
          <MDTypography variant="button" color="text" display="block" data-testid="tenant-counts">
            New tenants: <strong>{sheet.new_rows}</strong> &middot; Updates to existing tenants:{" "}
            <strong>{sheet.update_rows}</strong>
          </MDTypography>
        )}

        {sheet.changes?.length > 0 && !isSkipped && <TenantChanges sheet={sheet} />}

        {sheet.method_breakdown && (
          <MDBox mt={1}>
            <Stack direction="row" spacing={1} flexWrap="wrap">
              {Object.entries(sheet.method_breakdown).map(([method, count]) => (
                <Chip key={method} size="small" variant="outlined" label={`${method}: ${count}`} />
              ))}
            </Stack>
          </MDBox>
        )}

        <MDBox mt={2} maxWidth={340}>
          <FormControl size="small" fullWidth>
            <InputLabel id={`action-label-${sheet.domain}`}>Action for this sheet</InputLabel>
            <Select
              labelId={`action-label-${sheet.domain}`}
              label="Action for this sheet"
              value={action}
              onChange={(e) => onActionChange(sheet.domain, e.target.value)}
            >
              {ACTION_OPTIONS.map((o) => (
                <MenuItem key={o.value} value={o.value}>
                  {o.label}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        </MDBox>

        {sheet.domain === "deposit_slip" && !isSkipped && (
          <MDBox mt={2}>
            <MDTypography variant="caption" color="text" display="block" mb={0.5}>
              Optional — one scan (PDF or image) applied to every deposit-slip row in this upload.
            </MDTypography>
            <Button variant="outlined" component="label" color="info" size="small">
              {attachment ? attachment.name : "Attach scan"}
              <input
                hidden
                type="file"
                accept="image/*,application/pdf"
                onChange={(e) => onAttachmentChange(e.target.files?.[0] || null)}
              />
            </Button>
            {attachment && (
              <Button
                variant="text"
                color="error"
                size="small"
                startIcon={<CloseIcon />}
                onClick={() => onAttachmentChange(null)}
                sx={{ ml: 1 }}
              >
                Remove
              </Button>
            )}
          </MDBox>
        )}

        {sheet.errors?.length > 0 && !isSkipped && (
          <MDBox mt={1.5}>
            <MDTypography variant="caption" fontWeight="bold" color="error">
              Rejected rows {sheet.errors.length > 50 ? "(showing first 50)" : ""}
            </MDTypography>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Row</TableCell>
                  <TableCell>Field</TableCell>
                  <TableCell>Reason</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {sheet.errors.slice(0, 50).map((e, i) => (
                  // eslint-disable-next-line react/no-array-index-key
                  <TableRow key={i}>
                    <TableCell>{e.row ?? "—"}</TableCell>
                    <TableCell>{e.field}</TableCell>
                    <TableCell>{e.message}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </MDBox>
        )}
      </CardContent>
    </Card>
  );
}

SheetCard.propTypes = {
  sheet: PropTypes.object.isRequired, // eslint-disable-line react/forbid-prop-types
  action: PropTypes.string.isRequired,
  onActionChange: PropTypes.func.isRequired,
  attachment: PropTypes.object, // eslint-disable-line react/forbid-prop-types
  onAttachmentChange: PropTypes.func.isRequired,
};
SheetCard.defaultProps = { attachment: null };

function ReviewScreen({
  inspectResult,
  perSheetActions,
  onActionChange,
  attachment,
  onAttachmentChange,
  market,
  fileName,
  uploader,
  checkedAt,
}) {
  if (!inspectResult) return null;

  const sheets = inspectResult.sheets || [];
  const unrecognized = inspectResult.unrecognized_sheets || [];

  return (
    <MDBox mt={3}>
      {market && (
        <Alert severity="info" icon={false} sx={{ mb: 1, fontWeight: "bold" }}>
          Uploading to {market.name} ({market.code})
        </Alert>
      )}
      <Alert severity="info" sx={{ mb: 2 }}>
        <strong>Validation only — nothing saved yet.</strong> Review each sheet below, choose an
        action per sheet, then configure how to save.
      </Alert>

      <FileDetails
        fileName={fileName}
        sheets={sheets}
        market={market}
        uploader={uploader}
        checkedAt={checkedAt}
      />

      {unrecognized.length > 0 && (
        <Alert severity="warning" sx={{ mb: 2 }}>
          {unrecognized.length} sheet(s) not recognized and will be skipped: {unrecognized.join(", ")}
        </Alert>
      )}

      {sheets.map((s) => (
        <SheetCard
          key={s.domain}
          sheet={s}
          action={perSheetActions[s.domain] || "upsert"}
          onActionChange={onActionChange}
          attachment={s.domain === "deposit_slip" ? attachment : null}
          onAttachmentChange={onAttachmentChange}
        />
      ))}
    </MDBox>
  );
}

ReviewScreen.propTypes = {
  inspectResult: PropTypes.object, // eslint-disable-line react/forbid-prop-types
  perSheetActions: PropTypes.object.isRequired, // eslint-disable-line react/forbid-prop-types
  onActionChange: PropTypes.func.isRequired,
  attachment: PropTypes.object, // eslint-disable-line react/forbid-prop-types
  onAttachmentChange: PropTypes.func.isRequired,
  market: PropTypes.shape({ code: PropTypes.string, name: PropTypes.string }),
  fileName: PropTypes.string,
  uploader: PropTypes.string,
  checkedAt: PropTypes.instanceOf(Date),
};
ReviewScreen.defaultProps = {
  inspectResult: null,
  attachment: null,
  market: null,
  fileName: "",
  uploader: "",
  checkedAt: null,
};

export default ReviewScreen;
