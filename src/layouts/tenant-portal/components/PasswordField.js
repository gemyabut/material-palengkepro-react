// BUG-184 (Heart MDU-060): a password field with a show/hide (eye) toggle, for the tenant portal screens.
// Starts hidden; the toggle is a plain (non-submit) button with an aria-label; everything else is TextField.
import { useState } from "react";
import PropTypes from "prop-types";
import { IconButton, InputAdornment, TextField } from "@mui/material";
import Visibility from "@mui/icons-material/Visibility";
import VisibilityOff from "@mui/icons-material/VisibilityOff";

export default function PasswordField({ InputProps, disabled, ...rest }) {
  const [shown, setShown] = useState(false);
  return (
    <TextField
      {...rest}
      type={shown ? "text" : "password"}
      disabled={disabled}
      InputProps={{
        ...InputProps,
        endAdornment: (
          <InputAdornment position="end">
            <IconButton
              type="button"
              edge="end"
              aria-label={shown ? "Hide password" : "Show password"}
              onClick={() => setShown((prev) => !prev)}
              disabled={disabled}
            >
              {shown ? <VisibilityOff /> : <Visibility />}
            </IconButton>
          </InputAdornment>
        ),
      }}
    />
  );
}

PasswordField.propTypes = {
  InputProps: PropTypes.object,
  disabled: PropTypes.bool,
};
