import hashlib
import secrets
from datetime import timedelta

from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.mail import send_mail
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from .authentication import verify_firebase_id_token
from .models import (
    AdminAction,
    OwnerAuditLog,
    OwnerInvitation,
    UserNotification,
    UserProfile,
)
from .permissions import (
    DEFAULT_SECONDARY_OWNER_PERMISSIONS,
    IsPrimaryOwner,
    SECONDARY_OWNER_PERMISSION_KEYS,
    get_effective_owner_permissions,
    normalize_secondary_permissions,
)

User = get_user_model()


def _hash_token(raw_token: str) -> str:
    return hashlib.sha256(raw_token.encode('utf-8')).hexdigest()


def _record_owner_audit(
    actor,
    action: str,
    affected_user=None,
    affected_email: str = '',
    previous_level: str = '',
    new_level: str = '',
    details: dict | None = None,
    success: bool = True,
):
    OwnerAuditLog.objects.create(
        actor=actor,
        action=action,
        affected_user=affected_user,
        affected_email=(affected_email or (affected_user.email if affected_user else ''))[:254],
        previous_level=previous_level,
        new_level=new_level,
        details=details or {},
        success=success,
    )
    if actor and getattr(actor, 'is_authenticated', False):
        prof = getattr(actor, 'profile', None)
        if prof:
            prof.last_admin_activity_at = timezone.now()
            prof.save(update_fields=['last_admin_activity_at'])


def _notify_user(user, title: str, message: str):
    if user:
        UserNotification.objects.create(
            user=user,
            title=title[:150],
            message=message[:500],
        )


def _notify_primary_owners(title: str, message: str):
    primaries = User.objects.filter(
        profile__role=UserProfile.Role.PRIMARY_OWNER,
        is_active=True,
    )
    for po in primaries:
        _notify_user(po, title, message)


def _owner_level_label(role: str) -> str:
    if role == UserProfile.Role.PRIMARY_OWNER:
        return 'PRIMARY_OWNER'
    if role == UserProfile.Role.SECONDARY_OWNER:
        return 'SECONDARY_OWNER'
    return 'USER'


def _permission_percentage(role: str, perms: dict) -> int:
    if role == UserProfile.Role.PRIMARY_OWNER:
        return 100
    if role == UserProfile.Role.SECONDARY_OWNER:
        total = len(SECONDARY_OWNER_PERMISSION_KEYS)
        enabled = sum(1 for k in SECONDARY_OWNER_PERMISSION_KEYS if perms.get(k, False))
        # Secondary Owner max tier is 90% (cannot modify owner hierarchy / primary owner)
        return int(round((enabled / total) * 90)) if total else 0
    return 0


def _serialize_owner_row(user, request=None):
    profile = user.profile
    avatar_url = profile.avatar_url or None
    if profile.avatar:
        avatar_url = (
            request.build_absolute_uri(profile.avatar.url)
            if request
            else profile.avatar.url
        )
    effective_perms = get_effective_owner_permissions(user)
    recent_actions = [
        {
            'id': log.id,
            'action_type': log.action_type,
            'summary': log.summary,
            'created_at': log.created_at,
        }
        for log in AdminAction.objects.filter(admin_user=user)[:5]
    ]
    return {
        'id': user.id,
        'username': user.username,
        'email': user.email,
        'full_name': profile.full_name or user.username,
        'avatar_url': avatar_url,
        'role': profile.role,
        'owner_level': _owner_level_label(profile.role),
        'permission_level': _permission_percentage(profile.role, effective_perms),
        'owner_permissions': effective_perms,
        'is_active': user.is_active,
        'email_verified': profile.email_verified,
        'auth_provider': profile.auth_provider,
        'owner_appointed_at': profile.owner_appointed_at,
        'last_login': user.last_login,
        'last_admin_activity_at': profile.last_admin_activity_at,
        'recent_actions': recent_actions,
    }


def _verify_recent_reauth(request) -> tuple[bool, str]:
    """
    For critical actions (like removing an owner), require a fresh Firebase ID token
    when authenticated via Firebase Bearer header (auth_time within 10 minutes),
    or explicit confirmation when running local Django session auth in tests.
    """
    auth_header = request.META.get('HTTP_AUTHORIZATION', '')
    if auth_header.startswith('Bearer '):
        raw_token = auth_header[7:].strip()
        try:
            claims = verify_firebase_id_token(raw_token)
        except Exception:
            return False, 'Fresh Google authentication token is invalid or expired.'
        auth_time = claims.get('auth_time')
        now_ts = int(timezone.now().timestamp())
        if auth_time and (now_ts - int(auth_time)) > 600:
            return (
                False,
                'Please re-authenticate with Google to complete this critical action.',
            )
        return True, ''

    if request.data.get('confirm_reauth') is True and request.user.is_authenticated:
        return True, ''
    return False, 'Re-authentication confirmation is required for this critical action.'


@api_view(['GET'])
@permission_classes([IsPrimaryOwner])
def owner_management_list_view(request):
    owners_qs = (
        User.objects.filter(
            profile__role__in=[
                UserProfile.Role.PRIMARY_OWNER,
                UserProfile.Role.SECONDARY_OWNER,
            ]
        )
        .select_related('profile')
        .order_by('profile__role', 'date_joined')
    )

    q = (request.query_params.get('q') or '').strip().lower()
    owners = []
    for u in owners_qs:
        row = _serialize_owner_row(u, request)
        if q and q not in (
            f"{row['full_name']} {row['email']} {row['username']} {row['owner_level']}"
        ).lower():
            continue
        owners.append(row)

    # Expire stale pending invitations automatically
    OwnerInvitation.objects.filter(
        status=OwnerInvitation.Status.PENDING,
        expires_at__lt=timezone.now(),
    ).update(status=OwnerInvitation.Status.EXPIRED)

    invitations = [
        {
            'id': inv.id,
            'email': inv.email,
            'target_role': inv.target_role,
            'target_level': _owner_level_label(inv.target_role),
            'permissions': inv.permissions,
            'status': inv.status,
            'invited_by': inv.invited_by.email if inv.invited_by else 'Primary Owner',
            'expires_at': inv.expires_at,
            'created_at': inv.created_at,
        }
        for inv in OwnerInvitation.objects.filter(
            status=OwnerInvitation.Status.PENDING
        ).select_related('invited_by')[:50]
    ]

    audit_logs = [
        {
            'id': log.id,
            'actor_email': log.actor.email if log.actor else 'system',
            'action': log.action,
            'affected_email': log.affected_email,
            'previous_level': log.previous_level,
            'new_level': log.new_level,
            'details': log.details,
            'success': log.success,
            'created_at': log.created_at,
        }
        for log in OwnerAuditLog.objects.select_related('actor')[:100]
    ]

    return Response(
        {
            'owners': owners,
            'invitations': invitations,
            'audit_logs': audit_logs,
            'permission_keys': list(SECONDARY_OWNER_PERMISSION_KEYS),
        }
    )


@api_view(['POST'])
@permission_classes([IsPrimaryOwner])
def owner_add_or_invite_view(request):
    email = (request.data.get('email') or '').strip().lower()
    target_level = (request.data.get('target_level') or 'SECONDARY_OWNER').strip().upper()
    if not email or '@' not in email:
        return Response(
            {'detail': 'A valid email address is required.'},
            status=status.HTTP_400_BAD_REQUEST,
        )

    if target_level not in ('PRIMARY_OWNER', 'SECONDARY_OWNER'):
        return Response(
            {'detail': 'Invalid owner level.'},
            status=status.HTTP_400_BAD_REQUEST,
        )

    target_role = (
        UserProfile.Role.PRIMARY_OWNER
        if target_level == 'PRIMARY_OWNER'
        else UserProfile.Role.SECONDARY_OWNER
    )
    perms = (
        dict(DEFAULT_SECONDARY_OWNER_PERMISSIONS)
        if target_role == UserProfile.Role.PRIMARY_OWNER
        else normalize_secondary_permissions(request.data.get('permissions'))
    )

    existing_user = User.objects.filter(email__iexact=email).first()
    if existing_user:
        prof, _ = UserProfile.objects.get_or_create(
            user=existing_user, defaults={'full_name': existing_user.username}
        )
        if not existing_user.is_active:
            return Response(
                {'detail': 'Cannot promote a suspended account. Reactivate the user first.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if not prof.email_verified:
            return Response(
                {'detail': 'The user must have a verified email address before becoming an owner.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if prof.role in (UserProfile.Role.PRIMARY_OWNER, UserProfile.Role.SECONDARY_OWNER):
            return Response(
                {'detail': 'This user already holds an owner role.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        prev_level = _owner_level_label(prof.role)
        prof.role = target_role
        prof.owner_permissions = perms
        prof.owner_appointed_at = timezone.now()
        prof.save(update_fields=['role', 'owner_permissions', 'owner_appointed_at'])
        if not existing_user.is_staff:
            existing_user.is_staff = True
            existing_user.save(update_fields=['is_staff'])

        _record_owner_audit(
            actor=request.user,
            action='owner_added',
            affected_user=existing_user,
            affected_email=existing_user.email,
            previous_level=prev_level,
            new_level=target_level,
            details={'permissions': perms},
        )
        _notify_user(
            existing_user,
            'Owner Access Granted',
            f'You have been appointed as a LinkSPOT {target_level.replace("_", " ").title()} by Primary Owner.',
        )
        _notify_primary_owners(
            'New Owner Added',
            f'{existing_user.email} was granted {target_level} access.',
        )
        return Response(
            {
                'mode': 'promoted',
                'owner': _serialize_owner_row(existing_user, request),
                'detail': f'{existing_user.email} has been granted {target_level} access.',
            },
            status=status.HTTP_201_CREATED,
        )

    # Create a single-use, time-limited invitation for an unregistered user
    OwnerInvitation.objects.filter(
        email__iexact=email, status=OwnerInvitation.Status.PENDING
    ).update(status=OwnerInvitation.Status.REVOKED)

    raw_token = secrets.token_urlsafe(32)
    invitation = OwnerInvitation.objects.create(
        email=email,
        target_role=target_role,
        permissions=perms,
        token_hash=_hash_token(raw_token),
        invited_by=request.user,
        expires_at=timezone.now() + timedelta(hours=72),
    )

    invite_url = f"{settings.FRONTEND_URL.rstrip('/')}/owner-invite?token={raw_token}"
    if getattr(settings, 'EMAIL_CONFIGURED', False):
        send_mail(
            subject='LinkSPOT Owner Invitation',
            message=(
                f'You have been invited as a LinkSPOT {target_level.replace("_", " ")}. '
                f'Sign in with Google ({email}) and accept the invitation here: {invite_url}'
            ),
            from_email=settings.DEFAULT_FROM_EMAIL,
            recipient_list=[email],
            fail_silently=True,
        )

    _record_owner_audit(
        actor=request.user,
        action='owner_invited',
        affected_email=email,
        previous_level='NONE',
        new_level=target_level,
        details={'expires_at': invitation.expires_at.isoformat()},
    )
    return Response(
        {
            'mode': 'invited',
            'invite_url': invite_url,
            'invitation': {
                'id': invitation.id,
                'email': invitation.email,
                'target_level': target_level,
                'expires_at': invitation.expires_at,
            },
            'detail': f'Secure owner invitation created for {email}. They must sign in with Google and accept it.',
        },
        status=status.HTTP_201_CREATED,
    )


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def owner_accept_invitation_view(request):
    raw_token = (request.data.get('token') or '').strip()
    if not raw_token:
        return Response(
            {'detail': 'Invitation token is required.'},
            status=status.HTTP_400_BAD_REQUEST,
        )

    profile = getattr(request.user, 'profile', None)
    if not profile or not profile.email_verified or profile.auth_provider != 'google':
        return Response(
            {'detail': 'You must authenticate with a verified Google account to accept an owner invitation.'},
            status=status.HTTP_403_FORBIDDEN,
        )

    invitation = OwnerInvitation.objects.filter(
        token_hash=_hash_token(raw_token),
        status=OwnerInvitation.Status.PENDING,
    ).first()
    if not invitation:
        return Response(
            {'detail': 'This owner invitation is invalid or has already been used.'},
            status=status.HTTP_400_BAD_REQUEST,
        )

    if invitation.expires_at < timezone.now():
        invitation.status = OwnerInvitation.Status.EXPIRED
        invitation.save(update_fields=['status'])
        return Response(
            {'detail': 'This owner invitation has expired.'},
            status=status.HTTP_400_BAD_REQUEST,
        )

    if (request.user.email or '').strip().lower() != invitation.email.strip().lower():
        _record_owner_audit(
            actor=request.user,
            action='owner_invitation_accepted',
            affected_user=request.user,
            affected_email=request.user.email,
            previous_level=_owner_level_label(profile.role),
            new_level=_owner_level_label(invitation.target_role),
            details={'reason': 'Email mismatch with invitation.'},
            success=False,
        )
        return Response(
            {'detail': 'Your Google email address does not match this invitation.'},
            status=status.HTTP_403_FORBIDDEN,
        )

    prev_level = _owner_level_label(profile.role)
    profile.role = invitation.target_role
    profile.owner_permissions = (
        dict(DEFAULT_SECONDARY_OWNER_PERMISSIONS)
        if invitation.target_role == UserProfile.Role.PRIMARY_OWNER
        else normalize_secondary_permissions(invitation.permissions)
    )
    profile.owner_appointed_at = timezone.now()
    profile.save(update_fields=['role', 'owner_permissions', 'owner_appointed_at'])

    if not request.user.is_staff:
        request.user.is_staff = True
        request.user.save(update_fields=['is_staff'])

    invitation.status = OwnerInvitation.Status.ACCEPTED
    invitation.accepted_at = timezone.now()
    invitation.accepted_by = request.user
    invitation.save(update_fields=['status', 'accepted_at', 'accepted_by'])

    new_level = _owner_level_label(profile.role)
    _record_owner_audit(
        actor=request.user,
        action='owner_invitation_accepted',
        affected_user=request.user,
        affected_email=request.user.email,
        previous_level=prev_level,
        new_level=new_level,
    )
    _notify_primary_owners(
        'Owner Invitation Accepted',
        f'{request.user.email} accepted their invitation and is now {new_level}.',
    )
    return Response(
        {
            'detail': f'Welcome! Your account now has {new_level} access.',
            'owner_level': new_level,
        }
    )


@api_view(['PATCH'])
@permission_classes([IsPrimaryOwner])
def owner_update_view(request, user_id):
    target = get_object_or_404(User, pk=user_id)
    profile = getattr(target, 'profile', None)
    if not profile or profile.role not in (
        UserProfile.Role.PRIMARY_OWNER,
        UserProfile.Role.SECONDARY_OWNER,
    ):
        return Response(
            {'detail': 'Target user is not currently an owner.'},
            status=status.HTTP_404_NOT_FOUND,
        )

    action = (request.data.get('action') or '').strip().lower()
    prev_level = _owner_level_label(profile.role)

    if action == 'promote':
        if profile.role == UserProfile.Role.PRIMARY_OWNER:
            return Response(
                {'detail': 'User is already a Primary Owner.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        profile.role = UserProfile.Role.PRIMARY_OWNER
        profile.owner_permissions = dict(DEFAULT_SECONDARY_OWNER_PERMISSIONS)
        profile.save(update_fields=['role', 'owner_permissions'])
        _record_owner_audit(
            actor=request.user,
            action='owner_promoted',
            affected_user=target,
            previous_level=prev_level,
            new_level='PRIMARY_OWNER',
        )
        _notify_user(
            target,
            'Promoted to Primary Owner',
            'Your LinkSPOT owner level was promoted to Primary Owner (100% access).',
        )
        _notify_primary_owners(
            'Owner Promoted',
            f'{target.email} was promoted to PRIMARY_OWNER.',
        )

    elif action == 'demote':
        if profile.role == UserProfile.Role.SECONDARY_OWNER:
            return Response(
                {'detail': 'User is already a Secondary Owner.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        primary_count = UserProfile.objects.filter(
            role=UserProfile.Role.PRIMARY_OWNER,
            user__is_active=True,
        ).count()
        if primary_count <= 1:
            return Response(
                {'detail': 'Cannot demote the final Primary Owner.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        profile.role = UserProfile.Role.SECONDARY_OWNER
        profile.owner_permissions = normalize_secondary_permissions(profile.owner_permissions)
        profile.save(update_fields=['role', 'owner_permissions'])
        _record_owner_audit(
            actor=request.user,
            action='owner_demoted',
            affected_user=target,
            previous_level=prev_level,
            new_level='SECONDARY_OWNER',
        )
        _notify_user(
            target,
            'Owner Level Updated',
            'Your LinkSPOT owner level was changed to Secondary Owner.',
        )

    elif action == 'update_permissions':
        if profile.role == UserProfile.Role.PRIMARY_OWNER:
            return Response(
                {'detail': 'Primary Owner always retains 100% access.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        new_perms = normalize_secondary_permissions(request.data.get('permissions'))
        profile.owner_permissions = new_perms
        profile.save(update_fields=['owner_permissions'])
        _record_owner_audit(
            actor=request.user,
            action='permissions_updated',
            affected_user=target,
            previous_level=prev_level,
            new_level=prev_level,
            details={'permissions': new_perms},
        )
        _notify_user(
            target,
            'Owner Permissions Updated',
            'Your Secondary Owner permissions were updated by the Primary Owner.',
        )

    elif action == 'toggle_status':
        if target.id == request.user.id:
            return Response(
                {'detail': 'You cannot suspend your own Primary Owner account.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if profile.role == UserProfile.Role.PRIMARY_OWNER:
            primary_count = UserProfile.objects.filter(
                role=UserProfile.Role.PRIMARY_OWNER,
                user__is_active=True,
            ).count()
            if target.is_active and primary_count <= 1:
                return Response(
                    {'detail': 'Cannot suspend the final active Primary Owner.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
        target.is_active = not target.is_active
        target.save(update_fields=['is_active'])
        _record_owner_audit(
            actor=request.user,
            action='owner_status_changed',
            affected_user=target,
            previous_level=prev_level,
            new_level=prev_level,
            details={'is_active': target.is_active},
        )
        _notify_user(
            target,
            'Owner Account Status Updated',
            f'Your owner account is now {"active" if target.is_active else "suspended"}.',
        )
    else:
        return Response(
            {'detail': 'Invalid owner management action.'},
            status=status.HTTP_400_BAD_REQUEST,
        )

    return Response({'owner': _serialize_owner_row(target, request)})


@api_view(['POST'])
@permission_classes([IsPrimaryOwner])
def owner_remove_view(request, user_id):
    ok, err = _verify_recent_reauth(request)
    if not ok:
        return Response({'detail': err}, status=status.HTTP_403_FORBIDDEN)

    target = get_object_or_404(User, pk=user_id)
    profile = getattr(target, 'profile', None)
    if not profile or profile.role not in (
        UserProfile.Role.PRIMARY_OWNER,
        UserProfile.Role.SECONDARY_OWNER,
    ):
        return Response(
            {'detail': 'Target user is not currently an owner.'},
            status=status.HTTP_404_NOT_FOUND,
        )

    if profile.role == UserProfile.Role.PRIMARY_OWNER:
        primary_count = UserProfile.objects.filter(
            role=UserProfile.Role.PRIMARY_OWNER,
            user__is_active=True,
        ).count()
        if primary_count <= 1:
            return Response(
                {'detail': 'Cannot remove the final Primary Owner.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

    prev_level = _owner_level_label(profile.role)
    profile.role = UserProfile.Role.USER
    profile.owner_permissions = {}
    profile.save(update_fields=['role', 'owner_permissions'])
    if target.is_staff:
        target.is_staff = False
        target.save(update_fields=['is_staff'])

    _record_owner_audit(
        actor=request.user,
        action='owner_removed',
        affected_user=target,
        previous_level=prev_level,
        new_level='USER',
    )
    _notify_user(
        target,
        'Owner Permissions Revoked',
        'Your LinkSPOT administrative owner permissions were revoked. Your normal user account, reviews, and submissions remain intact.',
    )
    _notify_primary_owners(
        'Owner Removed',
        f'{target.email} ({prev_level}) had owner permissions revoked.',
    )
    return Response(
        {
            'detail': f'Owner permissions revoked for {target.email}. Their normal account remains intact.',
        }
    )


@api_view(['POST'])
@permission_classes([IsPrimaryOwner])
def owner_revoke_invitation_view(request, invite_id):
    invitation = get_object_or_404(
        OwnerInvitation, pk=invite_id, status=OwnerInvitation.Status.PENDING
    )
    invitation.status = OwnerInvitation.Status.REVOKED
    invitation.save(update_fields=['status'])
    _record_owner_audit(
        actor=request.user,
        action='owner_invitation_revoked',
        affected_email=invitation.email,
        previous_level=_owner_level_label(invitation.target_role),
        new_level='REVOKED',
    )
    return Response({'detail': 'Invitation revoked.'})


@api_view(['GET'])
@permission_classes([IsPrimaryOwner])
def owner_audit_logs_view(request):
    logs = [
        {
            'id': log.id,
            'actor_email': log.actor.email if log.actor else 'system',
            'action': log.action,
            'affected_email': log.affected_email,
            'previous_level': log.previous_level,
            'new_level': log.new_level,
            'details': log.details,
            'success': log.success,
            'created_at': log.created_at,
        }
        for log in OwnerAuditLog.objects.select_related('actor')[:100]
    ]
    return Response({'results': logs})
