import { useState } from "react";
import MenuItem from "@mui/material/MenuItem";
import TextField from "@mui/material/TextField";
import MDBox from "components/MDBox";
import MDTypography from "components/MDTypography";

// W-39 (D218-2): the reasons a cashier can give for a difference. "Other" needs a note and is kept as
// "Other: <note>"; the field gives its form one text, so the data sent to the server keeps its shape.
export const VARIANCE_REASONS = [
  "Cash short",
  "Cash over",
  "Wrong amount recorded",
  "Receipt missing",
  "No small change",
];
const OTHER = "Other";
const OTHER_PREFIX = "Other:";

const isOther = (text) => (text || "").startsWith(OTHER_PREFIX);
const noteOf = (text) => text.slice(OTHER_PREFIX.length).trimStart();

// "" when the text is a valid reason; otherwise the message to show.
export function varianceReasonError(text) {
  const t = (text || "").trim();
  if (!t) return "Reason is required when variance is not zero.";
  if (VARIANCE_REASONS.includes(t)) return "";
  if (isOther(t) && noteOf(t).trim()) return "";
  return "Pick a reason from the list. For Other, add a note.";
}

// eslint-disable-next-line react/prop-types
export default function VarianceReasonField({ value, onChange, error }) {
  const text = value || "";
  // A count that already holds a text outside the list: the list starts empty and the old text shows under it.
  const [earlier] = useState(
    text && !VARIANCE_REASONS.includes(text) && !isOther(text) ? text : ""
  );
  const selected = VARIANCE_REASONS.includes(text) ? text : isOther(text) ? OTHER : "";

  const pick = (choice) => onChange(choice === OTHER ? `${OTHER_PREFIX} ` : choice);

  return (
    <MDBox>
      <TextField
        select
        label="Variance Reason *"
        value={selected}
        onChange={(e) => pick(e.target.value)}
        error={!!error}
        helperText={selected === OTHER ? undefined : error}
        fullWidth
      >
        {[...VARIANCE_REASONS, OTHER].map((r) => (
          <MenuItem key={r} value={r}>
            {r}
          </MenuItem>
        ))}
      </TextField>
      {earlier && (
        <MDTypography variant="caption" color="secondary" display="block" mt={0.5}>
          Earlier reason: {earlier}
        </MDTypography>
      )}
      {selected === OTHER && (
        <TextField
          label="Note *"
          multiline
          rows={2}
          value={noteOf(text)}
          onChange={(e) => onChange(`${OTHER_PREFIX} ${e.target.value}`)}
          error={!!error}
          helperText={error}
          fullWidth
          sx={{ mt: 1.5 }}
        />
      )}
    </MDBox>
  );
}
