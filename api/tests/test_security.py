import time

import jwt
import pytest

from app.core.config import settings
from app.core.security import (
    TokenError,
    decode_access_token,
    generate_refresh_token,
    hash_password,
    hash_token,
    issue_access_token,
    verify_password,
)


def test_password_roundtrip():
    h = hash_password("Sup3r-Secret-Value")
    assert verify_password("Sup3r-Secret-Value", h) and not verify_password("nope", h)
    assert verify_password("x", "not-a-hash") is False


def test_token_roundtrip_and_claims():
    token, expires_in = issue_access_token(42, "R01")
    claims = decode_access_token(token)
    assert (
        claims["sub"] == "42" and claims["role"] == "R01" and claims["typ"] == "access"
    )
    assert (
        claims["iss"] == "psf-accounts"
        and claims["aud"] == "psf-suite"
        and expires_in == 15 * 60
    )


@pytest.mark.parametrize(
    "change", [{"aud": "other"}, {"iss": "evil"}, {"exp": int(time.time()) - 3600}]
)
def test_token_rejected(change):
    claims = {
        "sub": "1",
        "iat": int(time.time()),
        "exp": int(time.time()) + 60,
        "iss": "psf-accounts",
        "aud": "psf-suite",
        "typ": "access",
        **change,
    }
    with pytest.raises(TokenError):
        decode_access_token(jwt.encode(claims, settings.SECRET_KEY, algorithm="HS256"))


def test_token_wrong_key_and_alg_none():
    token = jwt.encode(
        {
            "sub": "1",
            "iat": 1,
            "exp": 9999999999,
            "iss": "psf-accounts",
            "aud": "psf-suite",
        },
        "k" * 40,
    )
    with pytest.raises(TokenError):
        decode_access_token(token)
    unsigned = jwt.encode(
        {
            "sub": "1",
            "iat": 1,
            "exp": 9999999999,
            "iss": "psf-accounts",
            "aud": "psf-suite",
        },
        None,
        algorithm="none",
    )
    with pytest.raises(TokenError):
        decode_access_token(unsigned)


def test_refresh_token_hash():
    raw, hashed, exp = generate_refresh_token()
    assert hash_token(raw) == hashed and len(raw) >= 40
