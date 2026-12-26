from rest_framework.permissions import BasePermission

from .models import SecurityEvent, UserProfile
from .security_monitor import record_security_event

SECONDARY_OWNER_PERMISSION_KEYS = (
    'manage_submissions',
    'manage_websites',
    'manage_users',
    'manage_reviews',
    'manage_reports',
    'manage_categories',
    'view_analytics',
    'view_security',
    'manage_settings',
)

DEFAULT_SECONDARY_OWNER_PERMISSIONS = {
    key: True for key in SECONDARY_OWNER_PERMISSION_KEYS
}


def normalize_secondary_permissions(raw_perms: dict | None) -> dict[str, bool]:
    base = dict(DEFAULT_SECONDARY_OWNER_PERMISSIONS)
    if isinstance(raw_perms, dict):
        for key in SECONDARY_OWNER_PERMISSION_KEYS:
            if key in raw_perms:
                base[key] = bool(raw_perms[key])
    return base


def _get_fresh_profile(user):
    if not user or not user.is_authenticated or not user.is_active:
        return None
    return UserProfile.objects.filter(user_id=user.pk).first()


def get_effective_owner_permissions(user) -> dict[str, bool]:
    if is_primary_owner(user):
        return {key: True for key in SECONDARY_OWNER_PERMISSION_KEYS}
    profile = _get_fresh_profile(user)
    if profile and profile.email_verified and profile.role == UserProfile.Role.SECONDARY_OWNER:
        return normalize_secondary_permissions(profile.owner_permissions)
    return {}


def is_primary_owner(user) -> bool:
    profile = _get_fresh_profile(user)
    if not profile or not profile.email_verified:
        return False
    return profile.role == UserProfile.Role.PRIMARY_OWNER


def is_secondary_owner(user) -> bool:
    profile = _get_fresh_profile(user)
    if not profile or not profile.email_verified:
        return False
    return profile.role == UserProfile.Role.SECONDARY_OWNER


def is_exclusive_owner(user) -> bool:
    """Returns True if the user is either a verified Primary Owner or Secondary Owner."""
    return is_primary_owner(user) or is_secondary_owner(user)


def has_owner_permission(user, perm_key: str) -> bool:
    if is_primary_owner(user):
        return True
    if is_secondary_owner(user):
        return get_effective_owner_permissions(user).get(perm_key, False)
    return False


class IsExclusiveOwner(BasePermission):
    message = 'Owner access required.'

    def has_permission(self, request, view):
        allowed = is_exclusive_owner(request.user)
        if not allowed and request.user and request.user.is_authenticated:
            record_security_event(
                request=request,
                severity=SecurityEvent.Severity.HIGH,
                event_type='unauthorized_owner_access',
                endpoint=request.path,
                user_identifier=request.user.username,
                description=(
                    f'Authenticated non-owner user @{request.user.username} attempted '
                    f'to access owner-only endpoint.'
                ),
                action_taken='Blocked request with HTTP 403 Forbidden.',
            )
        return allowed


class IsPrimaryOwner(BasePermission):
    message = 'Primary Owner access required.'

    def has_permission(self, request, view):
        allowed = is_primary_owner(request.user)
        if not allowed and request.user and request.user.is_authenticated:
            record_security_event(
                request=request,
                severity=SecurityEvent.Severity.HIGH,
                event_type='unauthorized_primary_owner_access',
                endpoint=request.path,
                user_identifier=request.user.username,
                description=(
                    f'User @{request.user.username} attempted to access '
                    f'Primary-Owner-only endpoint.'
                ),
                action_taken='Blocked request with HTTP 403 Forbidden.',
            )
        return allowed


def require_owner_permission(perm_key: str):
    """DRF permission class factory checking both owner role and granular permission."""

    class GranularOwnerPermission(BasePermission):
        message = f'Owner permission "{perm_key}" is required.'

        def has_permission(self, request, view):
            allowed = has_owner_permission(request.user, perm_key)
            if not allowed and request.user and request.user.is_authenticated:
                record_security_event(
                    request=request,
                    severity=SecurityEvent.Severity.HIGH,
                    event_type='unauthorized_owner_access',
                    endpoint=request.path,
                    user_identifier=request.user.username,
                    description=(
                        f'User @{request.user.username} attempted to access '
                        f'endpoint requiring "{perm_key}" without permission.'
                    ),
                    action_taken='Blocked request with HTTP 403 Forbidden.',
                )
            return allowed

    GranularOwnerPermission.__name__ = f'RequireOwnerPerm_{perm_key}'
    return GranularOwnerPermission
