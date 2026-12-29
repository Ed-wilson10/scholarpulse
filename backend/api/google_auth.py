"""Google Identity Services sign-in helpers (SCRUM-12).

Google ID tokens are verified with the supported ``google-auth`` library. A
verified Google identity is keyed by the provider subject (``sub``) through
``GoogleAccount`` and is never silently linked to an existing password account.
"""

import time

from django.conf import settings
from django.contrib.auth.models import User
from django.db import IntegrityError, transaction
from django.db.models import Q
from google.auth import exceptions as google_auth_exceptions
from google.auth.transport import requests as google_requests
from google.oauth2 import id_token
from rest_framework_simplejwt.tokens import RefreshToken

from .models import GoogleAccount, Profile

GOOGLE_ISSUERS = {"accounts.google.com", "https://accounts.google.com"}


class GoogleSignInError(Exception):
    """A sign-in failure with an HTTP status and a client-safe message."""

    def __init__(self, detail, status_code=401):
        super().__init__(detail)
        self.detail = detail
        self.status_code = status_code


class GoogleAccountConflict(GoogleSignInError):
    def __init__(self):
        super().__init__(
            "An account with this email already exists. "
            "Sign in with your email and password instead.",
            status_code=409,
        )


def google_client_id():
    return (getattr(settings, "GOOGLE_CLIENT_ID", "") or "").strip()


def verify_google_credential(credential, *, client_id=None, now=None):
    """Validate a Google ID token and return its claims.

    ``google-auth`` checks the signature against Google's published keys and
    validates expiry (no clock skew), audience and issuer. The claims we rely on
    are then re-checked explicitly so the contract stays obvious and testable.
    """
    if not isinstance(credential, str) or not credential.strip():
        raise GoogleSignInError("A Google credential is required.", status_code=400)
    credential = credential.strip()

    audience = client_id if client_id is not None else google_client_id()
    if not audience:
        raise GoogleSignInError("Google sign-in is not configured.", status_code=503)

    try:
        claims = id_token.verify_oauth2_token(
            credential,
            google_requests.Request(),
            audience=audience,
            clock_skew_in_seconds=0,
        )
    except google_auth_exceptions.TransportError:
        raise GoogleSignInError(
            "Google sign-in is temporarily unavailable. Please try again.",
            status_code=503,
        ) from None
    except (ValueError, google_auth_exceptions.GoogleAuthError):
        raise GoogleSignInError(
            "Invalid or expired Google credential.", status_code=401
        ) from None

    if not isinstance(claims, dict):
        raise GoogleSignInError("Invalid Google credential.", status_code=401)

    if claims.get("iss") not in GOOGLE_ISSUERS:
        raise GoogleSignInError("Invalid Google credential.", status_code=401)

    claim_audience = claims.get("aud")
    if isinstance(claim_audience, list):
        audience_ok = audience in claim_audience
    else:
        audience_ok = claim_audience == audience
    if not audience_ok:
        raise GoogleSignInError("Invalid Google credential.", status_code=401)

    expiry = claims.get("exp")
    current_time = time.time() if now is None else now
    if (
        isinstance(expiry, bool)
        or not isinstance(expiry, (int, float))
        or expiry <= current_time
    ):
        raise GoogleSignInError("Google credential has expired.", status_code=401)

    if claims.get("email_verified") is not True:
        raise GoogleSignInError(
            "Your Google email address is not verified.", status_code=401
        )

    subject = claims.get("sub")
    if not isinstance(subject, str) or not subject.strip():
        raise GoogleSignInError("Invalid Google credential.", status_code=401)

    email = claims.get("email")
    if not isinstance(email, str) or "@" not in email.strip():
        raise GoogleSignInError("Invalid Google credential.", status_code=401)

    return claims


def _clean_name(value):
    return value.strip()[:150] if isinstance(value, str) else ""


def normalise_google_email(claims):
    email = claims.get("email")
    if not isinstance(email, str):
        raise GoogleSignInError("Invalid Google credential.", status_code=401)
    email = email.strip().lower()
    if not email or "@" not in email:
        raise GoogleSignInError("Invalid Google credential.", status_code=401)
    return email


def resolve_google_user(claims):
    """Return ``(user, created)`` for verified Google claims.

    Existing identities are matched by ``sub`` only. A verified Google email
    that matches an existing username or email is never auto-linked; callers
    get ``GoogleAccountConflict`` (HTTP 409) instead.
    """
    subject = claims.get("sub")
    if not isinstance(subject, str) or not subject.strip():
        raise GoogleSignInError("Invalid Google credential.", status_code=401)
    subject = subject.strip()
    email = normalise_google_email(claims)

    account = GoogleAccount.objects.select_related("user").filter(subject=subject).first()
    if account:
        return account.user, False

    email_owner = Q(username__iexact=email) | Q(email__iexact=email)
    if User.objects.filter(email_owner).exists():
        raise GoogleAccountConflict()

    try:
        with transaction.atomic():
            # Re-check inside the transaction to narrow concurrent sign-up races.
            account = (
                GoogleAccount.objects.select_related("user")
                .filter(subject=subject)
                .first()
            )
            if account:
                return account.user, False
            if User.objects.filter(email_owner).exists():
                raise GoogleAccountConflict()

            user = User(
                username=email,
                email=email,
                first_name=_clean_name(claims.get("given_name")),
                last_name=_clean_name(claims.get("family_name")),
            )
            user.set_unusable_password()
            user.save()
            Profile.objects.get_or_create(user=user)
            GoogleAccount.objects.create(user=user, subject=subject, email=email)
            return user, True
    except IntegrityError:
        pass

    account = GoogleAccount.objects.select_related("user").filter(subject=subject).first()
    if account:
        return account.user, False
    raise GoogleAccountConflict()


def profile_for(user):
    """Return the user's profile, creating it for legacy accounts if needed."""
    try:
        return user.profile
    except Profile.DoesNotExist:
        profile, _ = Profile.objects.get_or_create(user=user)
        user._state.fields_cache["profile"] = profile
        return profile


def onboarding_status_for(user):
    """Return the onboarding state stored on the profile (SCRUM-13 fields).

    Before the SCRUM-13 profile fields land, every profile is treated as
    ``not_started``; once they exist the stored value is returned unchanged.
    """
    profile = profile_for(user)
    return getattr(profile, "onboarding_status", None) or "not_started"


def issue_tokens_for_user(user):
    """Issue the same SimpleJWT access/refresh pair used by password login."""
    refresh = RefreshToken.for_user(user)
    return {"access": str(refresh.access_token), "refresh": str(refresh)}
