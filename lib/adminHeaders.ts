export function getAdminAuthHeaders(): Record<string, string> {
  if (typeof window === "undefined") return {};
  const raw =
    localStorage.getItem("admin_auth") ||
    localStorage.getItem("admin_token") ||
    sessionStorage.getItem("admin_token");
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    const token = parsed?.token || parsed?.accessToken || parsed?.jwt;
    return token ? { Authorization: `Bearer ${token}` } : {};
  } catch {
    return { Authorization: `Bearer ${raw}` };
  }
}
