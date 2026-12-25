from django.conf import settings
from django.contrib.auth import get_user_model
from google.auth.transport import requests as google_requests
from google.oauth2 import id_token as google_id_token
from rest_framework import authentication, exceptions

from .models import UserProfile

User = get_user_model()


def verify_firebase_id_token(raw_token: str) -> dict:
    """
    Verifies a Firebase ID token against Google's public X.509 certificates
    and checks audience/issuer for the configured Firebase project.
    """
    if not raw_token or not isinstance(raw_token, str):
        raise ValueError('Missing Firebase ID token.')

    project_id = getattr(settings, 'FIREBASE_PROJECT_ID', 'linkspot-8ba6c')
    claims = google_id_token.verify_firebase_token(
        raw_token.strip(),
        google_requests.Request(),
        audience=project_id,
    )
    if not claims or not claims.get('sub'):
        raise ValueError('Invalid Firebase token payload.')
    return claims


class FirebaseTokenAuthentication(authentication.BaseAuthentication):
    """Allows DRF endpoints to authenticate requests bearing a Firebase ID token."""

    def authenticate(self, request):
        auth_header = request.META.get('HTTP_AUTHORIZATION', '')
        if not auth_header.startswith('Bearer '):
            return None
        token = auth_header[7:].strip()
        if not token:
            return None
        try:
            claims = verify_firebase_id_token(token)
        except Exception as exc:
            raise exceptions.AuthenticationFailed('Invalid or expired Firebase token.') from exc

        profile = (
            UserProfile.objects.filter(firebase_uid=claims['sub'])
            .select_related('user')
            .first()
        )
        if not profile:
            raise exceptions.AuthenticationFailed('Firebase user is not registered.')
        if not profile.user.is_active:
            raise exceptions.AuthenticationFailed('User account is inactive.')
        return (profile.user, None)
