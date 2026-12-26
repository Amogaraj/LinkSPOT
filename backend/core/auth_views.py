import secrets
from datetime import timedelta

from django.conf import settings
from django.contrib.auth import authenticate, get_user_model, login, logout
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.core.mail import send_mail
from django.db.models import Avg, Count, Q
from django.utils import timezone
from django.views.decorators.csrf import ensure_csrf_cookie
from django.middleware.csrf import get_token
from PIL import Image
from rest_framework import serializers, status
from rest_framework.decorators import api_view, parser_classes, permission_classes
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response

from .models import Bookmark, Review, SecurityEvent, UserNotification, UserProfile, UserRecentlyViewed, Website
from .permissions import (
    get_effective_owner_permissions,
    is_exclusive_owner,
    is_primary_owner,
    is_secondary_owner,
)
from .security_monitor import record_security_event
from .serializers import WebsiteCardSerializer

User = get_user_model()


def _get_or_create_profile(user):
    profile, _ = UserProfile.objects.get_or_create(
        user=user,
        defaults={'full_name': user.get_full_name() or user.username},
    )
    return profile


def _serialize_user(user, request=None):
    profile = _get_or_create_profile(user)
    avatar_url = profile.avatar_url or None
    if profile.avatar:
        avatar_url = (
            request.build_absolute_uri(profile.avatar.url)
            if request
            else profile.avatar.url
        )

    owner_flag = is_exclusive_owner(user)
    primary_flag = is_primary_owner(user)
    secondary_flag = is_secondary_owner(user)
    owner_level = (
        'PRIMARY_OWNER'
        if primary_flag
        else ('SECONDARY_OWNER' if secondary_flag else None)
    )
    role_value = (
        'primary_owner'
        if primary_flag
        else ('secondary_owner' if secondary_flag else 'user')
    )
    submissions_qs = Website.objects.filter(submitted_by=user)

    completion_fields = [
        bool(profile.full_name.strip()),
        bool(user.email.strip()),
        bool(profile.bio.strip()),
        bool(avatar_url),
        bool(profile.email_verified),
    ]
    profile_completion = int((sum(completion_fields) / len(completion_fields)) * 100)

    return {
        'id': user.id,
        'username': user.username,
        'email': user.email,
        'is_active': user.is_active,
        'is_staff': owner_flag,
        'is_owner': owner_flag,
        'is_primary_owner': primary_flag,
        'is_secondary_owner': secondary_flag,
        'owner_level': owner_level,
        'owner_permissions': get_effective_owner_permissions(user),
        'role': role_value,
        'date_joined': user.date_joined,
        'profile': {
            'full_name': profile.full_name,
            'bio': profile.bio,
            'avatar_url': avatar_url,
            'email_verified': profile.email_verified,
            'auth_provider': profile.auth_provider,
            'preferences': profile.preferences or {},
            'profile_completion': profile_completion,
            'created_at': profile.created_at,
        },
        'stats': {
            'total_submissions': submissions_qs.count(),
            'approved_websites': submissions_qs.filter(
                status=Website.Status.APPROVED
            ).count(),
            'pending_submissions': submissions_qs.filter(
                status=Website.Status.PENDING
            ).count(),
            'rejected_submissions': submissions_qs.filter(
                status=Website.Status.REJECTED
            ).count(),
            'total_reviews': Review.objects.filter(user=user, is_deleted=False).count(),
            'saved_websites': Bookmark.objects.filter(user=user).count(),
        },
    }


@api_view(['GET'])
@permission_classes([AllowAny])
@ensure_csrf_cookie
def csrf_token_view(request):
    return Response({'detail': 'CSRF cookie set.', 'csrfToken': get_token(request)})


@api_view(['POST'])
@permission_classes([AllowAny])
def signup_view(request):
    full_name = (request.data.get('full_name') or '').strip()
    username = (request.data.get('username') or '').strip()
    email = (request.data.get('email') or '').strip().lower()
    password = request.data.get('password') or ''
    confirm_password = request.data.get('confirm_password') or ''
    accept_terms = bool(request.data.get('accept_terms'))

    errors = {}
    if not full_name:
        errors['full_name'] = 'Full name is required.'
    if not username or len(username) < 3:
        errors['username'] = 'Username must be at least 3 characters.'
    elif User.objects.filter(username__iexact=username).exists():
        errors['username'] = 'This username is already taken.'

    if not email or '@' not in email:
        errors['email'] = 'A valid email address is required.'
    elif User.objects.filter(email__iexact=email).exists():
        errors['email'] = 'An account with this email already exists.'

    if password != confirm_password:
        errors['confirm_password'] = 'Passwords do not match.'

    if not accept_terms:
        errors['accept_terms'] = 'You must accept the Terms of Service and Privacy Policy.'

    if errors:
        return Response({'errors': errors}, status=status.HTTP_400_BAD_REQUEST)

    try:
        validate_password(password)
    except DjangoValidationError as exc:
        return Response(
            {'errors': {'password': ' '.join(exc.messages)}},
            status=status.HTTP_400_BAD_REQUEST,
        )

    user = User.objects.create_user(
        username=username,
        email=email,
        password=password,
    )
    token = secrets.token_urlsafe(32)
    UserProfile.objects.create(
        user=user,
        full_name=full_name,
        email_verified=False,
        email_verification_token=token,
        email_verification_sent_at=timezone.now(),
    )

    email_sent = False
    if getattr(settings, 'EMAIL_CONFIGURED', False):
        verify_url = f'{settings.FRONTEND_URL}/verify-email?token={token}'
        send_mail(
            subject='Verify your LinkSpot account',
            message=f'Welcome to LinkSpot! Verify your email here: {verify_url}',
            from_email=settings.DEFAULT_FROM_EMAIL,
            recipient_list=[email],
            fail_silently=False,
        )
        email_sent = True

    login(request, user)
    return Response(
        {
            'user': _serialize_user(user, request),
            'email_configured': getattr(settings, 'EMAIL_CONFIGURED', False),
            'verification_email_sent': email_sent,
            'message': (
                'Account created. Please check your inbox to verify your email.'
                if email_sent
                else 'Account created. Email delivery is not configured on this server, so no verification email was sent.'
            ),
        },
        status=status.HTTP_201_CREATED,
    )


@api_view(['POST'])
@permission_classes([AllowAny])
def signin_view(request):
    identifier = (request.data.get('identifier') or '').strip()
    password = request.data.get('password') or ''
    remember_me = bool(request.data.get('remember_me'))

    if not identifier or not password:
        return Response(
            {'detail': 'Please enter your email or username and password.'},
            status=status.HTTP_400_BAD_REQUEST,
        )

    username_to_auth = identifier
    if '@' in identifier:
        matched_user = User.objects.filter(email__iexact=identifier).first()
        if matched_user:
            username_to_auth = matched_user.username

    user = authenticate(request, username=username_to_auth, password=password)
    if user is None or not user.is_active:
        record_security_event(
            request=request,
            severity=SecurityEvent.Severity.LOW,
            event_type='failed_auth',
            endpoint=request.path,
            user_identifier=identifier[:80],
            description='Failed sign-in attempt with invalid credentials or inactive account.',
            action_taken='Rejected authentication with HTTP 401 Unauthorized.',
        )
        # Never reveal whether a specific email/username exists
        return Response(
            {'detail': 'Invalid credentials. Please check your details and try again.'},
            status=status.HTTP_401_UNAUTHORIZED,
        )

    login(request, user)
    if remember_me:
        request.session.set_expiry(1209600)  # 14 days
    else:
        request.session.set_expiry(0)  # Browser session

    return Response({'user': _serialize_user(user, request)})


@api_view(['POST'])
@permission_classes([AllowAny])
def signout_view(request):
    logout(request)
    return Response({'detail': 'Signed out successfully.'})


@api_view(['GET', 'PATCH', 'DELETE'])
@permission_classes([IsAuthenticated])
@parser_classes([JSONParser, MultiPartParser, FormParser])
def me_view(request):
    user = request.user
    profile = _get_or_create_profile(user)

    if request.method == 'GET':
        return Response({'user': _serialize_user(user, request)})

    if request.method == 'DELETE':
        if is_exclusive_owner(user):
            return Response(
                {'detail': 'The exclusive owner account cannot be self-deleted.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        user.is_active = False
        user.save(update_fields=['is_active'])
        logout(request)
        return Response({'detail': 'Your account has been deactivated.'})

    # Explicitly reject role/privilege escalation attempts
    if 'role' in request.data or 'is_staff' in request.data or 'is_superuser' in request.data:
        record_security_event(
            request=request,
            severity=SecurityEvent.Severity.HIGH,
            event_type='privilege_escalation_attempt',
            endpoint=request.path,
            user_identifier=user.username,
            description=f'User @{user.username} attempted to modify protected role/privilege fields.',
            action_taken='Rejected request with HTTP 403 Forbidden.',
        )
        return Response(
            {'detail': 'You are not permitted to modify account roles.'},
            status=status.HTTP_403_FORBIDDEN,
        )

    full_name = request.data.get('full_name')
    bio = request.data.get('bio')
    preferences = request.data.get('preferences')
    avatar = request.FILES.get('avatar')

    if full_name is not None:
        profile.full_name = str(full_name).strip()[:150]
    if bio is not None:
        profile.bio = str(bio).strip()[:500]
    if isinstance(preferences, dict):
        profile.preferences = {
            'email_notifications': bool(preferences.get('email_notifications', True)),
            'public_profile': bool(preferences.get('public_profile', True)),
        }
    if avatar is not None:
        if avatar.size > 2 * 1024 * 1024:
            return Response(
                {'detail': 'Avatar image must be 2 MB or smaller.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        try:
            img = Image.open(avatar)
            img.verify()
        except Exception:
            return Response(
                {'detail': 'Uploaded file is not a valid image.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        avatar.seek(0)
        profile.avatar = avatar

    profile.save()
    return Response({'user': _serialize_user(user, request)})


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def me_activity_view(request):
    user = request.user
    ctx = {'request': request}

    submissions = (
        Website.objects.filter(submitted_by=user)
        .select_related('category')
        .annotate(
            average_rating=Avg('reviews__rating', filter=Q(reviews__is_deleted=False)),
            review_count=Count('reviews', filter=Q(reviews__is_deleted=False), distinct=True),
        )
        .order_by('-created_at')
    )
    submission_items = [
        {
            **WebsiteCardSerializer(w, context=ctx).data,
            'url': w.url,
            'status': w.status,
            'admin_feedback': w.admin_feedback,
        }
        for w in submissions
    ]

    reviews = (
        Review.objects.filter(user=user, is_deleted=False)
        .select_related('website')
        .order_by('-created_at')
    )
    review_items = [
        {
            'id': r.id,
            'website_id': r.website.id,
            'website_name': r.website.name,
            'website_slug': r.website.slug,
            'rating': r.rating,
            'title': r.title,
            'body': r.body,
            'created_at': r.created_at,
        }
        for r in reviews
    ]

    bookmarks = (
        Bookmark.objects.filter(user=user)
        .select_related('website__category')
        .order_by('-created_at')
    )
    saved_ids = [b.website_id for b in bookmarks]
    saved_qs = (
        Website.objects.filter(id__in=saved_ids, status=Website.Status.APPROVED)
        .select_related('category')
        .annotate(
            average_rating=Avg('reviews__rating', filter=Q(reviews__is_deleted=False)),
            review_count=Count('reviews', filter=Q(reviews__is_deleted=False), distinct=True),
        )
    )

    recent_ids = list(
        UserRecentlyViewed.objects.filter(user=user)
        .order_by('-viewed_at')
        .values_list('website_id', flat=True)[:6]
    )
    recent_qs = (
        Website.objects.filter(id__in=recent_ids, status=Website.Status.APPROVED)
        .select_related('category')
        .annotate(
            average_rating=Avg('reviews__rating', filter=Q(reviews__is_deleted=False)),
            review_count=Count('reviews', filter=Q(reviews__is_deleted=False), distinct=True),
        )
    )

    return Response(
        {
            'submissions': submission_items,
            'reviews': review_items,
            'saved_websites': WebsiteCardSerializer(saved_qs, many=True, context=ctx).data,
            'recently_viewed': WebsiteCardSerializer(recent_qs, many=True, context=ctx).data,
            'notifications': [
                {
                    'id': n.id,
                    'title': n.title,
                    'message': n.message,
                    'is_read': n.is_read,
                    'created_at': n.created_at,
                }
                for n in UserNotification.objects.filter(user=user)[:15]
            ],
        }
    )


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def mark_notifications_read_view(request):
    UserNotification.objects.filter(user=request.user, is_read=False).update(is_read=True)
    return Response({'detail': 'Notifications marked as read.'})


@api_view(['POST'])
@permission_classes([AllowAny])
def forgot_password_view(request):
    email = (request.data.get('email') or '').strip().lower()
    if not email or '@' not in email:
        return Response(
            {'detail': 'Please provide a valid email address.'},
            status=status.HTTP_400_BAD_REQUEST,
        )

    if not getattr(settings, 'EMAIL_CONFIGURED', False):
        return Response(
            {
                'email_configured': False,
                'detail': 'Password reset emails cannot be sent because email integration is not configured on this server.',
            },
            status=status.HTTP_503_SERVICE_UNAVAILABLE,
        )

    user = User.objects.filter(email__iexact=email, is_active=True).first()
    if user:
        profile = _get_or_create_profile(user)
        token = secrets.token_urlsafe(32)
        profile.password_reset_token = token
        profile.password_reset_sent_at = timezone.now()
        profile.save(update_fields=['password_reset_token', 'password_reset_sent_at'])

        reset_url = f'{settings.FRONTEND_URL}/reset-password?token={token}'
        send_mail(
            subject='Reset your LinkSpot password',
            message=f'Use this link to reset your LinkSpot password (valid for 1 hour): {reset_url}',
            from_email=settings.DEFAULT_FROM_EMAIL,
            recipient_list=[email],
            fail_silently=False,
        )

    return Response(
        {
            'email_configured': True,
            'detail': 'If an account matches that email address, a password reset link has been sent.',
        }
    )


@api_view(['POST'])
@permission_classes([AllowAny])
def reset_password_view(request):
    token = (request.data.get('token') or '').strip()
    new_password = request.data.get('password') or ''
    confirm_password = request.data.get('confirm_password') or ''

    if not token:
        return Response({'detail': 'Reset token is missing.'}, status=status.HTTP_400_BAD_REQUEST)
    if new_password != confirm_password:
        return Response({'detail': 'Passwords do not match.'}, status=status.HTTP_400_BAD_REQUEST)

    profile = UserProfile.objects.filter(password_reset_token=token).select_related('user').first()
    if not profile or not profile.password_reset_sent_at:
        return Response({'detail': 'Invalid or expired reset token.'}, status=status.HTTP_400_BAD_REQUEST)

    if timezone.now() - profile.password_reset_sent_at > timedelta(hours=1):
        return Response({'detail': 'This reset link has expired. Please request a new one.'}, status=status.HTTP_400_BAD_REQUEST)

    try:
        validate_password(new_password, user=profile.user)
    except DjangoValidationError as exc:
        return Response({'detail': ' '.join(exc.messages)}, status=status.HTTP_400_BAD_REQUEST)

    profile.user.set_password(new_password)
    profile.user.save()
    profile.password_reset_token = ''
    profile.password_reset_sent_at = None
    profile.save(update_fields=['password_reset_token', 'password_reset_sent_at'])

    return Response({'detail': 'Your password has been reset. You can now sign in.'})


@api_view(['POST'])
@permission_classes([AllowAny])
def verify_email_view(request):
    token = (request.data.get('token') or '').strip()
    if not token:
        return Response({'detail': 'Verification token is missing.'}, status=status.HTTP_400_BAD_REQUEST)

    profile = UserProfile.objects.filter(email_verification_token=token).first()
    if not profile:
        return Response({'detail': 'Invalid verification token.'}, status=status.HTTP_400_BAD_REQUEST)

    if profile.email_verified:
        return Response({'status': 'already_verified', 'detail': 'Email is already verified.'})

    if (
        profile.email_verification_sent_at
        and timezone.now() - profile.email_verification_sent_at > timedelta(hours=24)
    ):
        return Response(
            {'status': 'expired', 'detail': 'Verification link has expired. Please request a new one.'},
            status=status.HTTP_400_BAD_REQUEST,
        )

    profile.email_verified = True
    profile.email_verification_token = ''
    profile.save(update_fields=['email_verified', 'email_verification_token'])
    return Response({'status': 'verified', 'detail': 'Your email has been verified.'})


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def resend_verification_view(request):
    if not getattr(settings, 'EMAIL_CONFIGURED', False):
        return Response(
            {
                'email_configured': False,
                'detail': 'Verification emails cannot be sent because email integration is not configured on this server.',
            },
            status=status.HTTP_503_SERVICE_UNAVAILABLE,
        )

    profile = _get_or_create_profile(request.user)
    if profile.email_verified:
        return Response({'detail': 'Your email is already verified.'})

    token = secrets.token_urlsafe(32)
    profile.email_verification_token = token
    profile.email_verification_sent_at = timezone.now()
    profile.save(update_fields=['email_verification_token', 'email_verification_sent_at'])

    verify_url = f'{settings.FRONTEND_URL}/verify-email?token={token}'
    send_mail(
        subject='Verify your LinkSpot account',
        message=f'Verify your LinkSpot email here: {verify_url}',
        from_email=settings.DEFAULT_FROM_EMAIL,
        recipient_list=[request.user.email],
        fail_silently=False,
    )
    return Response({'email_configured': True, 'detail': 'Verification email sent.'})
