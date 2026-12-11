import PropTypes from "prop-types";
import {
  Alert,
  Button,
  Card,
  CardContent,
  FormControl,
  FormControlLabel,
  Radio,
  RadioGroup,
  Stack,
  TextField,
} from "@mui/material";
import SaveIcon from "@mui/icons-material/Save";
import MDBox from "components/MDBox";
import MDTypography from "components/MDTypography";

const SAVE_MODES = [
  { value: "commit", label: "Commit — save valid rows, report rejects (default)" },
  { value: "all_or_nothing", label: "All or nothing — roll back everything if any row is rejected" },
  { value: "all_with_warnings", label: "Save with warnings — commit despite rejects (requires approver)" },
];

// BUG-162 (D162-4): the words the Lead set for the confirm step.
export const CONFIRM_WARNING =
  "This action will affect financial records. Please review before confirming.";

function SavePanel({
  saveMode,
  onSaveModeChange,
  approverId,
  onApproverIdChange,
  onSave,
  saving,
  marketCode,
  onCancel,
  cancelling,
}) {
  const needsApprover = saveMode === "all_with_warnings";
  const disabled = saving || cancelling || (needsApprover && !approverId.trim());

  return (
    <Card sx={{ mt: 2 }}>
      <CardContent>
        <MDTypography variant="h6" mb={1}>
          3. Save options
        </MDTypography>
        <FormControl>
          <RadioGroup value={saveMode} onChange={(e) => onSaveModeChange(e.target.value)}>
            {SAVE_MODES.map((m) => (
              <FormControlLabel key={m.value} value={m.value} control={<Radio size="small" />} label={m.label} />
            ))}
          </RadioGroup>
        </FormControl>

        {needsApprover && (
          <MDBox mt={1} maxWidth={320}>
            <TextField
              label="Approver user ID"
              size="small"
              fullWidth
              value={approverId}
              onChange={(e) => onApproverIdChange(e.target.value)}
              helperText="Must be an Owner, Finance Manager, or Market Administrator user ID."
            />
          </MDBox>
        )}

        <Alert severity="warning" sx={{ mt: 2 }}>
          {CONFIRM_WARNING}
        </Alert>

        <Stack direction="row" spacing={2} mt={2}>
          <Button
            variant="contained"
            color="success"
            size="large"
            startIcon={<SaveIcon />}
            onClick={onSave}
            disabled={disabled}
          >
            {saving ? "Saving..." : "Confirm and Import"}
          </Button>
          <Button
            variant="outlined"
            color="error"
            size="large"
            onClick={onCancel}
            disabled={saving || cancelling}
          >
            Cancel Upload
          </Button>
        </Stack>
      </CardContent>
    </Card>
  );
}

SavePanel.propTypes = {
  saveMode: PropTypes.string.isRequired,
  onSaveModeChange: PropTypes.func.isRequired,
  approverId: PropTypes.string.isRequired,
  onApproverIdChange: PropTypes.func.isRequired,
  onSave: PropTypes.func.isRequired,
  saving: PropTypes.bool,
  marketCode: PropTypes.string,
  onCancel: PropTypes.func.isRequired,
  cancelling: PropTypes.bool,
};
SavePanel.defaultProps = { saving: false, marketCode: null, cancelling: false };

export default SavePanel;
