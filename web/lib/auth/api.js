export async function otpVerify(ticket, code) {
  return request("/api/v1/auth/otp/verify", {
    method: "POST",
    body: JSON.stringify({ ticket, code }),
  });
}

export async function otpResend(ticket) {
  return request("/api/v1/auth/otp/resend", {
    method: "POST",
    body: JSON.stringify({ ticket }),
  });
}
