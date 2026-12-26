import re
import secrets

from django.conf import settings
from django.contrib.auth import get_user_model, login
from django.utils import timezone
from django.utils.text import slugify
from rest_framework import status
from rest_framework.decorators import api_view, authentication_classes, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from .auth_views import _serialize_user
from .authentication import verify_firebase_id_token
from .models import SecurityEvent, UserProfile
from .permissions import DEFAULT_SECONDARY_OWNER_PERMISSIONS
from .security_monitor import record_security_event

User = get_user_model()


def _generate_unique_username(email: str, display_name: str) -> str:
    base_raw = (display_name or email.split('@')[0] or 'user').lower()
    base = re.sub(r'[^a-z0-9_]+', '_', slugify(base_raw)).strip('_')[:24] or 'user'
    candidate = base
    while User.objects.filter(username__iexact=candidate).exists():
        candidate = f'{base[:18]}_{secrets.token_hex(2)}'
    return candidate


def _determine_role(
    email: str, email_verified: bool, existing_profile: UserProfile | None = None
) -> str:
    primary_email = getattr(settings, 'PRIMARY_OWNER_EMAIL', '').strip().lower()
    secondary_email = getattr(settings, 'DEFAULT_SECONDARY_OWNER_EMAIL', '').strip().lower()

    if primary_email and email == primary_email and email_verified:
        return UserProfile.Role.PRIMARY_OWNER

    if existing_profile is not None:
        if not email_verified:
            return UserProfile.Role.USER
        if existing_profile.role in (
            UserProfile.Role.PRIMARY_OWNER,
            UserProfile.Role.SECONDARY_OWNER,
        ):
            return existing_profile.role
        if existing_profile.role == UserProfile.Role.OWNER and secondary_email and email == secondary_email:
            return UserProfile.Role.SECONDARY_OWNER
        return UserProfile.Role.USER

    if secondary_email and email == secondary_email and email_verified:
        return UserProfile.Role.SECONDARY_OWNER
    return UserProfile.Role.USER


def _find_existing_user(uid: str, email: str):
    profile = UserProfile.objects.filter(firebase_uid=uid).select_related('user').first()
    if profile:
        return profile.user, profile
    if email:
        existing_user = User.objects.filter(email__iexact=email).first()
        if existing_user:
            existing_profile, _ = UserProfile.objects.get_or_create(
                user=existing_user,
                defaults={'full_name': existing_user.username},
            )
            return existing_user, existing_profile
    return None, None


def _sync_existing_user(user, profile, claims: dict) -> User:
    uid = claims['sub']
    email = (claims.get('email') or '').strip().lower()
    display_name = (claims.get('name') or '').strip()
    picture = (claims.get('picture') or '').strip()[:500]
    email_verified = bool(claims.get('email_verified', False))
    target_role = _determine_role(email, email_verified, existing_profile=profile)

    changed = False
    if not profile.firebase_uid:
        profile.firebase_uid = uid
        changed = True
    if email_verified and not profile.email_verified:
        profile.email_verified = True
        changed = True
    if display_name and not profile.full_name:
        profile.full_name = display_name[:150]
        changed = True
    if picture and not profile.avatar_url:
        profile.avatar_url = picture
        changed = True
    if profile.role != target_role:
        profile.role = target_role
        changed = True
    if target_role in (UserProfile.Role.PRIMARY_OWNER, UserProfile.Role.SECONDARY_OWNER):
        if not profile.owner_appointed_at:
            profile.owner_appointed_at = timezone.now()
            changed = True
        if not profile.owner_permissions:
            profile.owner_permissions = dict(DEFAULT_SECONDARY_OWNER_PERMISSIONS)
            changed = True
    if profile.auth_provider == 'local':
        profile.auth_provider = 'google'
        changed = True
    if changed:
        profile.save()

    should_be_staff = target_role in (
        UserProfile.Role.PRIMARY_OWNER,
        UserProfile.Role.SECONDARY_OWNER,
    )
    if user.is_staff != should_be_staff:
        user.is_staff = should_be_staff
        user.save(update_fields=['is_staff'])
    return user


def _create_new_google_user(claims: dict) -> User:
    uid = claims['sub']
    email = (claims.get('email') or '').strip().lower()
    display_name = (claims.get('name') or '').strip()
    picture = (claims.get('picture') or '').strip()[:500]
    email_verified = bool(claims.get('email_verified', False))
    target_role = _determine_role(email, email_verified)
    is_owner_role = target_role in (
        UserProfile.Role.PRIMARY_OWNER,
        UserProfile.Role.SECONDARY_OWNER,
    )

    username = _generate_unique_username(email, display_name)
    user = User.objects.create_user(
        username=username,
        email=email,
        password=None,
        is_staff=is_owner_role,
    )
    UserProfile.objects.create(
        user=user,
        full_name=display_name[:150] or username,
        avatar_url=picture,
        role=target_role,
        owner_permissions=dict(DEFAULT_SECONDARY_OWNER_PERMISSIONS) if is_owner_role else {},
        owner_appointed_at=timezone.now() if is_owner_role else None,
        firebase_uid=uid,
        auth_provider='google',
        email_verified=email_verified,
    )
    return user


@api_view(['POST'])
@authentication_classes([])
@permission_classes([AllowAny])
def firebase_signin_view(request):
    auth_header = request.META.get('HTTP_AUTHORIZATION', '')
    raw_token = (
        auth_header[7:].strip()
        if auth_header.startswith('Bearer ')
        else (request.data.get('id_token') or '').strip()
    )
    if not raw_token:
        return Response(
            {'detail': 'Firebase ID token is required.'},
            status=status.HTTP_400_BAD_REQUEST,
        )

    mode = (request.data.get('mode') or 'signin').strip().lower()
    if mode not in ('signin', 'signup'):
        return Response(
            {'detail': 'Invalid authentication mode.'},
            status=status.HTTP_400_BAD_REQUEST,
        )

    try:
        claims = verify_firebase_id_token(raw_token)
    except Exception:
        record_security_event(
            request=request,
            severity=SecurityEvent.Severity.MEDIUM,
            event_type='invalid_firebase_token',
            endpoint=request.path,
            description='Invalid or expired Firebase ID token presented to /api/auth/firebase/.',
            action_taken='Rejected token with HTTP 401 Unauthorized.',
        )
        return Response(
            {'detail': 'Invalid or expired Google authentication token.'},
            status=status.HTTP_401_UNAUTHORIZED,
        )

    uid = claims['sub']
    email = (claims.get('email') or '').strip().lower()
    existing_user, existing_profile = _find_existing_user(uid, email)

    if mode == 'signup':
        if existing_user:
            return Response(
                {
                    'code': 'account_exists',
                    'detail': 'This account already exists. Please sign in instead.',
                },
                status=status.HTTP_409_CONFLICT,
            )
        user = _create_new_google_user(claims)
        login(request, user, backend='django.contrib.auth.backends.ModelBackend')
        request.session.set_expiry(1209600)
        return Response(
            {'user': _serialize_user(user, request)},
            status=status.HTTP_201_CREATED,
        )

    # Strict Sign-In: existing registered users only
    if not existing_user or not existing_profile:
        return Response(
            {
                'code': 'account_not_found',
                'detail': 'Account not found. Please sign up first to create your LinkSPOT account.',
            },
            status=status.HTTP_404_NOT_FOUND,
        )

    if not existing_user.is_active:
        return Response(
            {
                'code': 'account_disabled',
                'detail': 'This account has been deactivated.',
            },
            status=status.HTTP_403_FORBIDDEN,
        )

    user = _sync_existing_user(existing_user, existing_profile, claims)
    login(request, user, backend='django.contrib.auth.backends.ModelBackend')
    request.session.set_expiry(1209600)
    return Response({'user': _serialize_user(user, request)}, status=status.HTTP_200_OK)
