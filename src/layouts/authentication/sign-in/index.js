import React, { useEffect, useState } from "react";
import {
  Card,
  CardContent,
  TextField,
  Button,
  Typography,
  Box,
  Alert,
  Checkbox,
  FormControlLabel,
  InputAdornment,
  IconButton,
  CircularProgress,
} from "@mui/material";
import { Visibility, VisibilityOff } from "@mui/icons-material";
import { useLocation, useNavigate } from "react-router-dom";
import { jwtDecode } from "jwt-decode";
import axios from "axios";
import { useAuth } from "context/AuthContext";
import { debugLog } from "layouts/stalls/utils/debug";
import { getAccessToken, getRefreshToken, hasSession } from "utils/session";
import {
  landingPathForRole,
  hasWebAccess,
  NO_WEB_ACCESS_MESSAGE,
  TEMP_PASSWORD_PATH,
} from "utils/landingPath";

const API_URL =
  process.env.REACT_APP_API_URL ||
  `${window.location.protocol}//${window.location.hostname}:8000/api`;

function SignIn() {
  const [credentials, setCredentials] = useState({ username: "", password: "" });
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const { setUserProfile } = useAuth();

  // BUG-177: the page a guarded route sent us from (kept by ProtectedRoute); never an auth page.
  const askedFor = location.state?.from;
  const returnTo = askedFor && !askedFor.startsWith("/authentication/") ? askedFor : null;

  // BUG-177: opening the sign-in page with a working session goes straight to the user's landing page
  // (unless that role has no web access: then the page stays so the user can sign in as someone else).
  useEffect(() => {
    if (!hasSession()) return;
    try {
      const claims = jwtDecode(getAccessToken() || getRefreshToken());
      if (hasWebAccess(claims.role, false))
        navigate(returnTo || landingPathForRole(claims.role), { replace: true });
    } catch (err) {
      /* unreadable token: stay on the sign-in page */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleChange = (e) => {
    setCredentials((prev) => ({
      ...prev,
      [e.target.name]: e.target.value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage("");
    setLoading(true);

    try {
      debugLog("[SignIn] Authenticating...");

      const authRes = await axios.post(`${API_URL}/auth/jwt/create/`, {
        username: credentials.username,
        password: credentials.password,
      });

      const { access, refresh } = authRes.data;

      const storage = rememberMe ? localStorage : sessionStorage;
      storage.setItem("access_token", access);
      storage.setItem("refresh_token", refresh);

      const profileRes = await axios.get(`${API_URL}/users/profile/`, {
        headers: { Authorization: `Bearer ${access}` },
      });

      debugLog("[SignIn] Profile loaded:", profileRes.data);

      // A role with no web screens: say so here, and don't keep the sign-in.
      if (!hasWebAccess(profileRes.data.role, profileRes.data.is_staff)) {
        ["access_token", "refresh_token"].forEach((k) => {
          localStorage.removeItem(k);
          sessionStorage.removeItem(k);
        });
        setErrorMessage(NO_WEB_ACCESS_MESSAGE);
        return;
      }
      setUserProfile(profileRes.data);

      // MDU-022: a staff account still on the temporary password its creator
      // set must change it first — the server refuses everything else.
      const userRole = profileRes.data.role;
      if (
        userRole !== "tenant" &&
        (authRes.data.must_change_password || profileRes.data.must_change_password)
      ) {
        navigate(TEMP_PASSWORD_PATH, { replace: true });
        return;
      }

      // Role-based landing page (UAT patch 2026-07-04)
      navigate(returnTo || landingPathForRole(userRole));
    } catch (err) {
      const detail = err.response?.data?.detail || "Login failed. Please try again.";
      debugLog("[SignIn] Login failed:", err);
      setErrorMessage(detail);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box
      display="flex"
      justifyContent="center"
      alignItems="center"
      minHeight="100vh"
      bgcolor="#f3f6fb"
    >
      <Card sx={{ minWidth: 350, p: 3 }}>
        <CardContent>
          <Typography variant="h5" gutterBottom>
            PalengkeProPH Login
          </Typography>
          <form onSubmit={handleSubmit}>
            <TextField
              name="username"
              label="Username, Email, Mobile, or Staff ID"
              placeholder="e.g. juan123, 0917... or COL-0001"
              fullWidth
              margin="normal"
              value={credentials.username}
              onChange={handleChange}
              required
              autoComplete="username"
              helperText="Enter your username, email address, mobile number, or staff ID"
              disabled={loading}
            />
            <TextField
              name="password"
              label="Password"
              type={showPassword ? "text" : "password"}
              fullWidth
              margin="normal"
              value={credentials.password}
              onChange={handleChange}
              required
              autoComplete="current-password"
              disabled={loading}
              InputProps={{
                endAdornment: (
                  <InputAdornment position="end">
                    <IconButton
                      onClick={() => setShowPassword((prev) => !prev)}
                      edge="end"
                      disabled={loading}
                    >
                      {showPassword ? <VisibilityOff /> : <Visibility />}
                    </IconButton>
                  </InputAdornment>
                ),
              }}
            />
            <FormControlLabel
              control={
                <Checkbox
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  disabled={loading}
                />
              }
              label="Remember me"
              sx={{ mt: 1, mb: 1 }}
            />

            {errorMessage && (
              <Alert severity="error" sx={{ mt: 2 }}>
                {errorMessage}
              </Alert>
            )}

            <Button
              type="submit"
              variant="contained"
              color="primary"
              fullWidth
              sx={{ mt: 2 }}
              disabled={loading}
              startIcon={loading && <CircularProgress size={18} />}
            >
              {loading ? "Logging in..." : "Login"}
            </Button>

            <Box display="flex" justifyContent="space-between" mt={2}>
              <Button
                variant="text"
                size="small"
                onClick={() => navigate("/authentication/forgot-password")}
                disabled={loading}
              >
                Forgot password?
              </Button>
            </Box>
          </form>
        </CardContent>
      </Card>
    </Box>
  );
}

export default SignIn;
