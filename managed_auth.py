"""Server-side adapter for Supabase Auth. Provider tokens are never persisted."""
import base64
import hashlib
import json
import re
import uuid
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode, urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener


class AuthError(Exception):
    def __init__(self, status=502):
        self.status = status


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


def valid_email(email):
    return isinstance(email, str) and len(email) <= 254 and bool(re.fullmatch(r"[^@\s]+@[^@\s]+", email))


class ManagedAuth:
    def __init__(self, url, key):
        parsed = urlsplit(url)
        if parsed.scheme != "https" or not parsed.hostname or parsed.username or parsed.password or parsed.path not in ("", "/") or parsed.query or parsed.fragment:
            raise ValueError("PATHWAY_AUTH_URL must be the HTTPS origin of the approved Supabase project.")
        if not key.startswith("sb_publishable_"):
            raise ValueError("PATHWAY_AUTH_KEY must be a Supabase publishable key.")
        self.base = url.rstrip("/") + "/auth/v1"
        self.key = key
        self.http = build_opener(NoRedirect())

    def request(self, path, data=None, token=None):
        headers = {"apikey": self.key, "Accept": "application/json"}
        if token:
            headers["Authorization"] = "Bearer " + token
        if data is not None:
            headers["Content-Type"] = "application/json"
        req = Request(self.base + path, headers=headers, data=json.dumps(data).encode() if data is not None else None)
        try:
            with self.http.open(req, timeout=8) as response:
                body = response.read(262145)
                if len(body) > 262144:
                    raise AuthError()
                result = json.loads(body)
                if not isinstance(result, dict):
                    raise AuthError()
                return result
        except HTTPError as error:
            error.close()
            raise AuthError(error.code) from None
        except (URLError, TimeoutError, ValueError):
            raise AuthError() from None

    def google_url(self, callback, verifier):
        challenge = base64.urlsafe_b64encode(hashlib.sha256(verifier.encode("ascii")).digest()).decode().rstrip("=")
        return self.base + "/authorize?" + urlencode({
            "provider": "google", "redirect_to": callback, "scopes": "openid email profile",
            "code_challenge": challenge, "code_challenge_method": "s256",
        })

    def start_recovery(self, email):
        try:
            self.request("/otp", {"email": email, "create_user": False})
        except AuthError as error:
            # Provider account state must not affect the email-request response.
            if error.status not in (400, 403, 404, 422, 429):
                raise

    def finish_recovery(self, email, code):
        return self.verified_identity(self.request("/verify", {"email": email, "token": code, "type": "email"}))

    def finish_google(self, code, verifier):
        return self.verified_identity(self.request("/token?grant_type=pkce", {"auth_code": code, "code_verifier": verifier}))

    def verified_identity(self, session):
        token = session.get("access_token")
        if not isinstance(token, str) or not token or len(token) > 16384:
            raise AuthError()
        user = self.request("/user", token=token)
        try:
            subject = str(uuid.UUID(user["id"]))
        except (KeyError, TypeError, ValueError, AttributeError):
            raise AuthError() from None
        email = user.get("email")
        if not valid_email(email) or not user.get("email_confirmed_at"):
            raise AuthError(403)
        return subject, email
