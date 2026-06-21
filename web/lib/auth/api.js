async function request(path, options = {}) {
  const res = await fetch(path, {
    ...options,
    credentials: "include",
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
  });
  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.detail || `HTTP ${res.status}`);
    err.status = res.status;
    err.body = data;
    throw err;
  }
  return data;
}

export const login = (email, password) =>
  request("/api/v1/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });

export const refresh = () =>
  request("/api/v1/auth/refresh", { method: "POST" });

export const logout = () => request("/api/v1/auth/logout", { method: "POST" });

export const getMe = (accessToken) =>
  request("/api/v1/auth/me", {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

export const changePassword = (accessToken, currentPassword, newPassword) =>
  request("/api/v1/auth/password/change", {
    method: "POST",
    headers: { Authorization: `Bearer ${accessToken}` },
    body: JSON.stringify({
      current_password: currentPassword,
      new_password: newPassword,
    }),
  });
