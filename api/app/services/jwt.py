def issue_otp_ticket(
    user_id: int, role_code: str, otp_purpose: str = "login"
) -> tuple[str, int]:
    expires_in = 5 * 60
    exp = _now() + timedelta(seconds=expires_in)
    payload = {
        "sub": str(user_id),
        "role": role_code,
        "iss": settings.JWT_ISSUER,
        "aud": settings.JWT_AUDIENCE,
        "iat": int(_now().timestamp()),
        "exp": int(exp.timestamp()),
        "typ": "otp_ticket",
        "otp_purpose": otp_purpose,
    }
    token = jwt.encode(payload, settings.SECRET_KEY, algorithm=settings.JWT_ALGORITHM)
    return token, expires_in


def decode_otp_ticket(token: str) -> dict:
    payload = jwt.decode(
        token,
        settings.SECRET_KEY,
        algorithms=[settings.JWT_ALGORITHM],
        issuer=settings.JWT_ISSUER,
        audience=settings.JWT_AUDIENCE,
    )
    if payload.get("typ") != "otp_ticket":
        raise JWTError("Not an OTP ticket")
    return payload
