from django.conf import settings
from rest_framework.permissions import BasePermission

from .models import SecurityEvent
from .security_monitor import record_security_event


def is_exclusive_owner(user) -> bool:
    """
    Strictly verifies that the user is authenticated, active, has verified email,
    matches the exclusive OWNER_EMAIL allowlist, and holds the 'owner' role.
    """
    if not user or not user.is_authenticated or not user.is_active:
        return False
    owner_email = getattr(settings, 'OWNER_EMAIL', '').strip().lower()
    if not owner_email or (user.email or '').strip().lower() != owner_email:
        return False
    profile = getattr(user, 'profile', None)
    if not profile:
        return False
    return profile.role == 'owner' and profile.email_verified is True


class IsExclusiveOwner(BasePermission):
    message = 'Exclusive owner access required.'

    def has_permission(self, request, view):
        allowed = is_exclusive_owner(request.user)
        if not allowed and request.user and request.user.is_authenticated:
            record_security_event(
                request=request,
                severity=SecurityEvent.Severity.HIGH,
                event_type='unauthorized_owner_access',
                endpoint=request.path,
                user_identifier=request.user.username,
                description=f'Authenticated non-owner user @{request.user.username} attempted to access owner-only endpoint.',
                action_taken='Blocked request with HTTP 403 Forbidden.',
            )
        return allowed
