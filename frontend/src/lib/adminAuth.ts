// Reading the admin's token out of storage.
//
// This resolution order already existed in three places (the dashboard, the
// seller message modal, the refunds page), each written out by hand. The order
// matters and is easy to get subtly wrong: the ADMIN key has to be checked
// first, because a plain user signed in on the same browser also has a "token",
// and picking that one sends admin requests as that user — which fails as a
// 403 that looks like a permissions bug rather than a wrong-token bug.
//
// New admin components import this instead of writing a fourth copy.

const ADMIN_TOKEN_KEYS = [
  "tokun_admin_token",
  "adminToken",
  "token",
  "tokun_token",
  "accessToken",
  "authToken",
] as const;

export function getAdminToken(): string {
  for (const key of ADMIN_TOKEN_KEYS) {
    const value = localStorage.getItem(key);
    // Stored with a "Bearer " prefix in at least one place historically —
    // stripped here so callers can add exactly one.
    if (value) return value.replace(/^Bearer\s+/i, "").trim();
  }
  return "";
}

export function adminAuthHeaders(): Record<string, string> {
  const token = getAdminToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

/* Everything the admin login writes (pages/AdminLogin.tsx), plus the legacy
   "adminToken" key getAdminToken still reads. Not "token" / "tokun_token":
   those belong to a normal user session in the same browser, and an admin
   logging out of the panel should not sign that person out of the site. */
const ADMIN_SESSION_KEYS = [
  "tokun_admin_token",
  "tokun_admin_id",
  "tokun_admin_email",
  "tokun_admin_auth",
  "adminToken",
] as const;

/**
 * Log the admin out everywhere, then clear this browser.
 *
 * The server call bumps the admin's tokenVersion, so every admin token issued
 * so far — this one, and any copied to another device — stops working. The
 * local keys are cleared whether or not that call succeeds: being offline must
 * not leave someone unable to log out of this machine.
 */
export async function logoutAdmin(apiBase: string): Promise<void> {
  const token = localStorage.getItem("tokun_admin_token") || "";
  if (token) {
    try {
      await fetch(`${apiBase}/api/admin/auth/logout`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token.replace(/^Bearer\s+/i, "")}` },
      });
    } catch {
      /* clear locally regardless */
    }
  }
  for (const key of ADMIN_SESSION_KEYS) localStorage.removeItem(key);
}
