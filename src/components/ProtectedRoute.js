import React from "react";
import PropTypes from "prop-types";
import { Navigate, useLocation } from "react-router-dom";
import { hasSession, getAccessToken, getRefreshToken, SIGN_IN_PATH } from "utils/session";

// BUG-177: routes that need no session. Everything else is guarded (see App.js).
// Sign-in, forgot/reset password and change-temporary-password live under /authentication/;
// the tenant portal has its own sign-in under /tenant/ (and the legacy /tenant-portal).
export function isPublicRoute(path = "") {
  return (
    path.startsWith("/authentication/") || path === "/tenant-portal" || path.startsWith("/tenant/")
  );
}

// Utility to get role from the JWT (the access token, or the refresh token when only that is left).
function getRoleFromToken() {
  const token = getAccessToken() || getRefreshToken();
  if (!token) return "guest";
  try {
    const payload = JSON.parse(atob(token.split(".")[1]));
    return payload.role || "guest";
  } catch {
    return "guest";
  }
}

/**
 * Usage:
 * <ProtectedRoute roles={["admin", "market_manager"]}>
 *   <Tenants />
 * </ProtectedRoute>
 * Without a session (no access token and no refresh token) it redirects to the sign-in page and
 * remembers the page asked for, so signing in returns there. If roles is not provided, any
 * signed-in user can pass.
 */
export default function ProtectedRoute({ children, roles }) {
  const location = useLocation();

  if (!hasSession()) {
    return (
      <Navigate
        to={SIGN_IN_PATH}
        replace
        state={{ from: `${location.pathname}${location.search}` }}
      />
    );
  }

  if (roles && !roles.includes(getRoleFromToken())) {
    // Logged in, but wrong role
    return <Navigate to="/dashboard" replace />;
  }

  return children;
}

ProtectedRoute.propTypes = {
  children: PropTypes.node,
  roles: PropTypes.arrayOf(PropTypes.string),
};
