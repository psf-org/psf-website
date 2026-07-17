// Guarantees only ONE /auth/refresh is in flight at a time.
// Without this, React StrictMode's double-effect fires two refreshes;
// with token rotation the second one carries a revoked token and 401s,
// killing a perfectly good session.

let _inflight = null;
let _dead = false; // once refresh 401s, stop trying until a real login

export function markSessionDead() {
  _dead = true;
  _inflight = null;
}

export function markSessionAlive() {
  _dead = false;
}

export function refreshOnce() {
  if (_dead)
    return Promise.reject(
      Object.assign(new Error("session_dead"), { status: 401 }),
    );
  if (_inflight) return _inflight;

  _inflight = fetch("/api/v1/auth/refresh", {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
  })
    .then(async (res) => {
      if (res.status === 401) {
        markSessionDead();
        const err = new Error("unauthorized");
        err.status = 401;
        throw err;
      }
      if (!res.ok) {
        const err = new Error(`HTTP ${res.status}`);
        err.status = res.status;
        throw err;
      }
      return res.json();
    })
    .finally(() => {
      _inflight = null;
    });

  return _inflight;
}
