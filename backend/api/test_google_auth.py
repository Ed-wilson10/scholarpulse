import datetime as dt
import time
from types import SimpleNamespace
from unittest.mock import patch

import jwt
from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import rsa
from cryptography.x509.oid import NameOID
from django.contrib.auth.models import User
from django.test import override_settings
from django.utils import timezone
from google.auth import exceptions as google_auth_exceptions
from rest_framework.test import APITestCase
from rest_framework_simplejwt.tokens import AccessToken, RefreshToken

from .google_auth import onboarding_status_for
from .models import GoogleAccount, Profile

CLIENT_ID = "test-client-id.apps.googleusercontent.com"
KID = "test-google-key"
_MISSING = object()


def make_signing_material():
    """Create a throwaway RSA key and self-signed certificate for test tokens."""
    key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    name = x509.Name([x509.NameAttribute(NameOID.COMMON_NAME, "scholarpulse-test-google")])
    now = dt.datetime.now(dt.timezone.utc)
    certificate = (
        x509.CertificateBuilder()
        .subject_name(name)
        .issuer_name(name)
        .public_key(key.public_key())
        .serial_number(x509.random_serial_number())
        .not_valid_before(now - dt.timedelta(minutes=5))
        .not_valid_after(now + dt.timedelta(days=1))
        .sign(key, hashes.SHA256())
    )
    private_pem = key.private_bytes(
        serialization.Encoding.PEM,
        serialization.PrivateFormat.PKCS8,
        serialization.NoEncryption(),
    )
    certificate_pem = certificate.public_bytes(serialization.Encoding.PEM).decode("ascii")
    return private_pem, certificate_pem


@override_settings(GOOGLE_CLIENT_ID=CLIENT_ID)
class GoogleAuthApiTests(APITestCase):
    """End-to-end tests for POST /api/auth/google/ and JWT session handling.

    Tokens are really signed with RS256 and validated by google-auth; only the
    certificate download is patched so tests never touch the network.
    """

    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        cls.private_pem, cls.certificate_pem = make_signing_material()
        cls.other_private_pem, _ = make_signing_material()

    def setUp(self):
        super().setUp()
        fetch_certs = patch(
            "google.oauth2.id_token._fetch_certs",
            return_value={KID: self.certificate_pem},
        )
        fetch_certs.start()
        self.addCleanup(fetch_certs.stop)

    def claims(self, **overrides):
        now = int(time.time())
        data = {
            "iss": "https://accounts.google.com",
            "aud": CLIENT_ID,
            "sub": "google-sub-1",
            "email": "Ama.Student@Example.com",
            "email_verified": True,
            "given_name": "  Ama  ",
            "family_name": " Mensah ",
            "iat": now,
            "exp": now + 3600,
        }
        data.update(overrides)
        return {key: value for key, value in data.items() if value is not _MISSING}

    def make_token(self, private_pem=None, **overrides):
        return jwt.encode(
            self.claims(**overrides),
            private_pem or self.private_pem,
            algorithm="RS256",
            headers={"kid": KID},
        )

    def post_google(self, credential):
        return self.client.post(
            "/api/auth/google/", {"credential": credential}, format="json"
        )

    def sign_in(self, **overrides):
        response = self.post_google(self.make_token(**overrides))
        self.assertEqual(response.status_code, 200, response.content)
        return response.json()

    # ------------------------------------------------------------------ new users

    def test_new_google_user_is_registered_with_jwt_pair_and_onboarding_state(self):
        response = self.post_google(self.make_token())
        self.assertEqual(response.status_code, 200, response.content)
        body = response.json()

        self.assertTrue(body["is_new_user"])
        self.assertEqual(body["onboarding_status"], "not_started")
        self.assertIn("access", body)
        self.assertIn("refresh", body)
        self.assertEqual(body["user"]["email"], "ama.student@example.com")
        self.assertEqual(body["user"]["first_name"], "Ama")
        self.assertEqual(body["user"]["last_name"], "Mensah")
        self.assertIn("profile", body["user"])

        user = User.objects.get(username="ama.student@example.com")
        self.assertEqual(user.email, "ama.student@example.com")
        self.assertFalse(user.has_usable_password())
        self.assertTrue(Profile.objects.filter(user=user).exists())
        account = GoogleAccount.objects.get(user=user)
        self.assertEqual(account.subject, "google-sub-1")
        self.assertEqual(account.email, "ama.student@example.com")

        # The access token authenticates existing protected endpoints.
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {body['access']}")
        me = self.client.get("/api/auth/me/")
        self.assertEqual(me.status_code, 200, me.content)
        self.assertEqual(me.json()["email"], "ama.student@example.com")
        self.client.credentials()

        # The refresh token uses the existing refresh endpoint.
        refreshed = self.client.post(
            "/api/auth/refresh/", {"refresh": body["refresh"]}, format="json"
        )
        self.assertEqual(refreshed.status_code, 200, refreshed.content)
        self.assertIn("access", refreshed.json())

    def test_both_google_issuer_forms_are_accepted(self):
        for index, issuer in enumerate(["accounts.google.com", "https://accounts.google.com"]):
            with self.subTest(issuer=issuer):
                body = self.sign_in(
                    iss=issuer,
                    sub=f"google-sub-issuer-{index}",
                    email=f"issuer{index}@example.com",
                )
                self.assertTrue(body["is_new_user"])

    def test_google_signin_ignores_stale_bearer_token(self):
        self.client.credentials(HTTP_AUTHORIZATION="Bearer stale-or-invalid-token")
        response = self.post_google(self.make_token())
        self.assertEqual(response.status_code, 200, response.content)
        self.assertTrue(response.json()["is_new_user"])

    # ------------------------------------------------------------ returning users

    def test_returning_google_user_is_matched_by_subject_not_email(self):
        first = self.sign_in(sub="google-sub-returning", email="first@example.com")
        first_user_id = first["user"]["id"]
        self.assertTrue(first["is_new_user"])

        # Google can change the email on an account; identity still follows sub.
        second = self.sign_in(
            sub="google-sub-returning",
            email="renamed@example.com",
            given_name="Ama",
            family_name="Mensah",
        )
        self.assertFalse(second["is_new_user"])
        self.assertEqual(second["user"]["id"], first_user_id)
        self.assertEqual(second["user"]["email"], "first@example.com")
        self.assertEqual(second["onboarding_status"], "not_started")
        self.assertEqual(User.objects.count(), 1)
        self.assertEqual(GoogleAccount.objects.count(), 1)
        account = GoogleAccount.objects.get(subject="google-sub-returning")
        self.assertEqual(account.user_id, first_user_id)
        self.assertEqual(account.email, "first@example.com")

        third = self.sign_in(sub="google-sub-returning", email="first@example.com")
        self.assertFalse(third["is_new_user"])
        self.assertEqual(third["user"]["id"], first_user_id)

    # -------------------------------------------------------------- conflicts

    def test_existing_password_account_is_not_silently_linked(self):
        register = self.client.post(
            "/api/auth/register/",
            {
                "email": "student@example.com",
                "password": "Student12345!",
                "first_name": "Kofi",
                "last_name": "Boateng",
            },
            format="json",
        )
        self.assertEqual(register.status_code, 201, register.content)

        response = self.post_google(
            self.make_token(sub="google-sub-attacker", email="STUDENT@example.com")
        )
        self.assertEqual(response.status_code, 409, response.content)
        self.assertIn("email and password", response.json()["detail"])
        self.assertEqual(User.objects.count(), 1)
        self.assertEqual(GoogleAccount.objects.count(), 0)

        # Password login keeps working and no profile data was changed.
        login = self.client.post(
            "/api/auth/login/",
            {"username": "student@example.com", "password": "Student12345!"},
            format="json",
        )
        self.assertEqual(login.status_code, 200, login.content)
        user = User.objects.get(username="student@example.com")
        self.assertTrue(user.check_password("Student12345!"))
        self.assertEqual(user.first_name, "Kofi")

    def test_conflict_detects_existing_username_or_email(self):
        cases = [
            {"username": "other@example.com", "email": "existing@example.com"},
            {"username": "existing@example.com", "email": "different@example.com"},
        ]
        for index, fields in enumerate(cases):
            with self.subTest(fields=fields):
                User.objects.create_user(password="Student12345!", **fields)
                response = self.post_google(
                    self.make_token(
                        sub=f"google-conflict-{index}", email="existing@example.com"
                    )
                )
                self.assertEqual(response.status_code, 409, response.content)
                self.assertEqual(GoogleAccount.objects.count(), 0)

    def test_google_account_never_takes_over_another_google_users_email(self):
        first = self.sign_in(sub="google-sub-owner", email="owner@example.com")
        response = self.post_google(
            self.make_token(sub="google-sub-new", email="owner@example.com")
        )
        self.assertEqual(response.status_code, 409, response.content)
        self.assertEqual(User.objects.count(), 1)
        self.assertEqual(GoogleAccount.objects.count(), 1)
        self.assertEqual(
            User.objects.get(pk=first["user"]["id"]).username, "owner@example.com"
        )

    # --------------------------------------------------------- invalid tokens

    def test_missing_or_blank_credential_returns_400(self):
        for payload in ({}, {"credential": ""}, {"credential": "   "}, {"credential": None}):
            with self.subTest(payload=payload):
                response = self.client.post("/api/auth/google/", payload, format="json")
                self.assertEqual(response.status_code, 400, response.content)
        self.assertEqual(User.objects.count(), 0)

    def test_invalid_expired_and_mismatched_tokens_are_rejected(self):
        now = int(time.time())
        cases = {
            "wrong audience": self.make_token(aud="someone-elses-client-id"),
            "wrong issuer": self.make_token(iss="https://evil.example.com"),
            "expired": self.make_token(iat=now - 7200, exp=now - 60),
            "signed with unknown key": self.make_token(private_pem=self.other_private_pem),
            "malformed": "not-a-google-jwt",
            "missing subject": self.make_token(sub=_MISSING),
            "blank subject": self.make_token(sub="   "),
            "missing email": self.make_token(email=_MISSING),
            "missing expiry": self.make_token(exp=_MISSING),
        }
        for label, token in cases.items():
            with self.subTest(case=label):
                response = self.post_google(token)
                self.assertEqual(response.status_code, 401, f"{label}: {response.content}")
                self.assertNotIn("access", response.json())
        self.assertEqual(User.objects.count(), 0)
        self.assertEqual(GoogleAccount.objects.count(), 0)

    def test_unverified_google_email_is_rejected(self):
        for index, value in enumerate([False, _MISSING, "true", 1, None]):
            with self.subTest(email_verified=value):
                token = self.make_token(
                    sub=f"google-unverified-{index}",
                    email=f"unverified{index}@example.com",
                    email_verified=value,
                )
                response = self.post_google(token)
                self.assertEqual(response.status_code, 401, response.content)
                self.assertIn("not verified", response.json()["detail"])
        self.assertEqual(User.objects.count(), 0)

    def test_google_signin_returns_503_when_not_configured(self):
        with self.settings(GOOGLE_CLIENT_ID=""):
            response = self.post_google(self.make_token())
        self.assertEqual(response.status_code, 503, response.content)
        self.assertIn("not configured", response.json()["detail"])
        self.assertEqual(User.objects.count(), 0)

    def test_google_signin_returns_503_when_google_keys_are_unavailable(self):
        with patch(
            "google.oauth2.id_token._fetch_certs",
            side_effect=google_auth_exceptions.TransportError("cert endpoint down"),
        ):
            response = self.post_google(self.make_token())
        self.assertEqual(response.status_code, 503, response.content)
        self.assertIn("temporarily unavailable", response.json()["detail"])
        self.assertEqual(User.objects.count(), 0)

    def test_disabled_google_account_is_rejected(self):
        first = self.sign_in(sub="google-sub-disabled", email="disabled@example.com")
        user = User.objects.get(pk=first["user"]["id"])
        user.is_active = False
        user.save(update_fields=["is_active"])

        response = self.post_google(
            self.make_token(sub="google-sub-disabled", email="disabled@example.com")
        )
        self.assertEqual(response.status_code, 403, response.content)
        self.assertNotIn("access", response.json())

    # ------------------------------------------------------- sessions: refresh, expiry, sign-out

    def test_expired_access_and_refresh_tokens_are_rejected(self):
        body = self.sign_in(sub="google-sub-expiry", email="expiry@example.com")

        expired_access = AccessToken(body["access"])
        expired_access.set_exp(lifetime=dt.timedelta(seconds=-5))
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {expired_access}")
        me = self.client.get("/api/auth/me/")
        self.assertEqual(me.status_code, 401, me.content)
        self.client.credentials()

        expired_refresh = RefreshToken(body["refresh"])
        expired_refresh.set_exp(lifetime=dt.timedelta(seconds=-5))
        refreshed = self.client.post(
            "/api/auth/refresh/", {"refresh": str(expired_refresh)}, format="json"
        )
        self.assertEqual(refreshed.status_code, 401, refreshed.content)

    def test_logout_revokes_refresh_token_for_google_session(self):
        body = self.sign_in(sub="google-sub-logout", email="logout@example.com")

        logout = self.client.post(
            "/api/auth/logout/", {"refresh": body["refresh"]}, format="json"
        )
        self.assertEqual(logout.status_code, 200, logout.content)
        self.assertEqual(logout.json()["detail"], "Signed out.")

        refreshed = self.client.post(
            "/api/auth/refresh/", {"refresh": body["refresh"]}, format="json"
        )
        self.assertEqual(refreshed.status_code, 401, refreshed.content)

        again = self.client.post(
            "/api/auth/logout/", {"refresh": body["refresh"]}, format="json"
        )
        self.assertEqual(again.status_code, 400, again.content)

    def test_logout_revokes_password_login_refresh_token(self):
        self.client.post(
            "/api/auth/register/",
            {
                "email": "password@example.com",
                "password": "Student12345!",
                "first_name": "Esi",
                "last_name": "Owusu",
            },
            format="json",
        )
        login = self.client.post(
            "/api/auth/login/",
            {"username": "password@example.com", "password": "Student12345!"},
            format="json",
        )
        self.assertEqual(login.status_code, 200, login.content)
        refresh_token = login.json()["refresh"]

        logout = self.client.post(
            "/api/auth/logout/", {"refresh": refresh_token}, format="json"
        )
        self.assertEqual(logout.status_code, 200, logout.content)
        refreshed = self.client.post(
            "/api/auth/refresh/", {"refresh": refresh_token}, format="json"
        )
        self.assertEqual(refreshed.status_code, 401, refreshed.content)

    def test_logout_rejects_missing_or_invalid_refresh_tokens(self):
        for payload in ({}, {"refresh": ""}, {"refresh": "not-a-token"}):
            with self.subTest(payload=payload):
                response = self.client.post("/api/auth/logout/", payload, format="json")
                self.assertEqual(response.status_code, 400, response.content)

    def test_google_signin_returns_onboarding_state_saved_via_profile_api(self):
        first = self.sign_in(sub="google-sub-onboarding", email="onboarding@example.com")
        self.assertEqual(first["onboarding_status"], "not_started")

        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {first['access']}")
        patched = self.client.patch(
            "/api/auth/me/", {"profile": {"programme": "BSc Computer Science"}}, format="json"
        )
        self.assertEqual(patched.status_code, 200, patched.content)
        self.assertEqual(patched.json()["profile"]["onboarding_status"], "in_progress")
        self.client.credentials()

        returned = self.sign_in(sub="google-sub-onboarding", email="onboarding@example.com")
        self.assertFalse(returned["is_new_user"])
        self.assertEqual(returned["onboarding_status"], "in_progress")
        self.assertEqual(returned["user"]["profile"]["onboarding_status"], "in_progress")
        self.assertEqual(returned["user"]["profile"]["programme"], "BSc Computer Science")

    # ------------------------------------------------------ onboarding state hook

    def test_onboarding_status_helper_reads_profile_field_when_present(self):
        user = User.objects.create_user(
            username="helper@example.com", email="helper@example.com", password="Helper12345!"
        )
        Profile.objects.get_or_create(user=user)
        self.assertEqual(onboarding_status_for(user), "not_started")
        with patch(
            "api.google_auth.profile_for",
            return_value=SimpleNamespace(onboarding_status="in_progress"),
        ):
            self.assertEqual(onboarding_status_for(user), "in_progress")
