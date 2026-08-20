// No imports. This module is a leaf — nothing here may import from context.jsx
// or any other auth module, or the graph cycles and exports come back undefined.

function formatErrorDetail(detail) {
  if (!detail) return null;
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) {
    return detail
      .map((d) => {
        const field = Array.isArray(d.loc) ? d.loc.slice(1).join(".") : "field";
        return `${field}: ${d.msg || "invalid"}`;
      })
      .join("; ");
  }
  return JSON.stringify(detail);
}

async function request(path, options = {}) {
  const res = await fetch(path, {
    ...options,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });

  if (res.status === 204) return null;

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const detailStr = formatErrorDetail(data.detail);
    const err = new Error(detailStr || `HTTP ${res.status}`);
    err.status = res.status;
    err.body = { ...data, detail: detailStr };
    throw err;
  }
  return data;
}

// ---------------------------------------------------------------------------
// Single-flight refresh state.
//
// Declared BEFORE any function that touches it, so there's no temporal-dead-zone
// surprise regardless of call order.
//
// Why this exists: the refresh token rotates on every successful /auth/refresh.
// React StrictMode double-invokes effects in dev, firing two refreshes at once —
// the first rotates the token, the second arrives holding the revoked one and
// 401s, killing a healthy session. One in-flight request, shared by all callers.
// ---------------------------------------------------------------------------
let _inflight = null;
let _dead = false;

export function markSessionAlive() {
  _dead = false;
  _inflight = null;
}

export function markSessionDead() {
  _dead = true;
  _inflight = null;
}

export function isSessionDead() {
  return _dead;
}

export async function refresh() {
  if (_dead) {
    const err = new Error("Session ended");
    err.status = 401;
    throw err;
  }
  if (_inflight) return _inflight;

  _inflight = request("/api/v1/auth/refresh", { method: "POST" })
    .catch((err) => {
      // A 401 means the session is genuinely gone. Retrying only produces
      // more 401s and more redirects.
      if (err.status === 401) _dead = true;
      throw err;
    })
    .finally(() => {
      _inflight = null;
    });

  return _inflight;
}

export async function login(email, password) {
  const data = await request("/api/v1/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
  markSessionAlive();
  return data;
}

export async function logout() {
  try {
    return await request("/api/v1/auth/logout", { method: "POST" });
  } finally {
    markSessionDead();
  }
}

export async function getMe(accessToken) {
  return request("/api/v1/auth/me", {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
}

export async function changePassword(
  accessToken,
  currentPassword,
  newPassword,
) {
  return request("/api/v1/auth/password/change", {
    method: "POST",
    headers: { Authorization: `Bearer ${accessToken}` },
    body: JSON.stringify({
      current_password: currentPassword,
      new_password: newPassword,
    }),
  });
}

// ---------------------------------------------------------------------------
// OTP resend. Used by /login/otp. Sends the current ticket, gets a fresh one.
// Named export so `import * as authApi` → `authApi.otpResend(...)` resolves.
// ---------------------------------------------------------------------------
export async function otpResend(ticket) {
  return request("/api/v1/auth/otp/resend", {
    method: "POST",
    body: JSON.stringify({ ticket }),
  });
}
