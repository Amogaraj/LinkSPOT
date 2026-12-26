from django.contrib.auth import get_user_model
from django.db.models import Avg, Count, Q, Sum
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.utils.text import slugify
from PIL import Image
from rest_framework import status
from rest_framework.decorators import api_view, parser_classes, permission_classes
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response

from .models import (
    AdminAction,
    Bookmark,
    Category,
    Review,
    SecurityEvent,
    UserChangeAuditLog,
    UserNotification,
    UserProfile,
    UserRecentlyViewed,
    Website,
    WebsiteReport,
)
from .permissions import (
    IsExclusiveOwner,
    IsPrimaryOwner,
    is_primary_owner,
    require_owner_permission,
)
from .security_monitor import record_security_event
from .submission_views import validate_safe_http_url

User = get_user_model()


def _log_admin_action(admin_user, action_type, target_type, target_id, summary):
    AdminAction.objects.create(
        admin_user=admin_user,
        action_type=action_type,
        target_type=target_type,
        target_id=target_id,
        summary=summary[:300],
    )
    if admin_user and getattr(admin_user, 'is_authenticated', False):
        prof = getattr(admin_user, 'profile', None)
        if prof:
            prof.last_admin_activity_at = timezone.now()
            prof.save(update_fields=['last_admin_activity_at'])


@api_view(['GET'])
@permission_classes([IsExclusiveOwner])
def admin_overview_view(request):
    total_clicks = (
        Website.objects.aggregate(total=Sum('outbound_clicks_count'))['total'] or 0
    )
    stats = {
        'total_users': User.objects.count(),
        'total_submissions': Website.objects.count(),
        'approved_websites': Website.objects.filter(status=Website.Status.APPROVED).count(),
        'pending_websites': Website.objects.filter(status=Website.Status.PENDING).count(),
        'rejected_websites': Website.objects.filter(status=Website.Status.REJECTED).count(),
        'total_reviews': Review.objects.filter(is_deleted=False).count(),
        'reported_websites': WebsiteReport.objects.filter(
            status=WebsiteReport.Status.OPEN
        ).count(),
        'outbound_clicks': total_clicks,
    }

    top_websites = list(
        Website.objects.filter(status=Website.Status.APPROVED)
        .order_by('-outbound_clicks_count')[:5]
        .values('id', 'name', 'domain', 'outbound_clicks_count')
    )

    category_breakdown = list(
        Category.objects.annotate(
            total=Count('websites', filter=Q(websites__status=Website.Status.APPROVED))
        )
        .filter(total__gt=0)
        .order_by('-total')
        .values('name', 'total')[:8]
    )

    recent_logs = [
        {
            'id': log.id,
            'admin_username': log.admin_user.username if log.admin_user else 'system',
            'action_type': log.action_type,
            'target_type': log.target_type,
            'target_id': log.target_id,
            'summary': log.summary,
            'created_at': log.created_at,
        }
        for log in AdminAction.objects.select_related('admin_user')[:30]
    ]

    return Response(
        {
            'stats': stats,
            'top_websites': top_websites,
            'category_breakdown': category_breakdown,
            'recent_logs': recent_logs,
        }
    )


@api_view(['GET'])
@permission_classes([IsExclusiveOwner])
def admin_websites_list_view(request):
    qs = (
        Website.objects.select_related('category', 'submitted_by')
        .annotate(
            average_rating=Avg('reviews__rating', filter=Q(reviews__is_deleted=False)),
            review_count=Count('reviews', filter=Q(reviews__is_deleted=False), distinct=True),
        )
        .order_by('-created_at')
    )
    status_filter = (request.query_params.get('status') or '').strip()
    if status_filter:
        qs = qs.filter(status=status_filter)

    q = (request.query_params.get('q') or '').strip()
    if q:
        qs = qs.filter(Q(name__icontains=q) | Q(domain__icontains=q))

    items = [
        {
            'id': w.id,
            'name': w.name,
            'slug': w.slug,
            'url': w.url,
            'domain': w.domain,
            'category_id': w.category_id,
            'category_name': w.category.name,
            'subcategory': w.subcategory,
            'short_description': w.short_description,
            'country': w.country,
            'status': w.status,
            'admin_feedback': w.admin_feedback,
            'is_verified': w.is_verified,
            'is_featured': w.is_featured,
            'outbound_clicks_count': w.outbound_clicks_count,
            'average_rating': w.average_rating,
            'review_count': w.review_count,
            'submitted_by': w.submitted_by.username if w.submitted_by else None,
            'submitted_by_email': w.submitted_by.email if w.submitted_by else None,
            'created_at': w.created_at,
        }
        for w in qs[:150]
    ]
    return Response({'results': items})


@api_view(['PATCH', 'DELETE'])
@permission_classes([IsExclusiveOwner])
def admin_website_update_view(request, website_id):
    website = get_object_or_404(Website, pk=website_id)

    if request.method == 'DELETE':
        name = website.name
        website.delete()
        _log_admin_action(
            request.user,
            'website_deleted',
            'Website',
            website_id,
            f'Removed website "{name}"',
        )
        return Response({'detail': 'Website deleted.'})

    changes = []

    new_status = request.data.get('status')
    if new_status in {c[0] for c in Website.Status.choices}:
        if website.status != new_status:
            website.status = new_status
            if new_status == Website.Status.APPROVED and not website.approved_at:
                website.approved_at = timezone.now()
            changes.append(f'status -> {new_status}')

    if 'admin_feedback' in request.data:
        website.admin_feedback = str(request.data.get('admin_feedback') or '').strip()[:1000]
        changes.append('feedback updated')

    if 'name' in request.data and str(request.data.get('name')).strip():
        website.name = str(request.data.get('name')).strip()[:150]
        changes.append('name updated')

    if 'url' in request.data:
        new_url = str(request.data.get('url') or '').strip()
        _domain, err = validate_safe_http_url(new_url)
        if err:
            return Response({'detail': err}, status=status.HTTP_400_BAD_REQUEST)
        website.url = new_url
        changes.append('url updated')

    if 'category_id' in request.data:
        cat = Category.objects.filter(pk=request.data.get('category_id')).first()
        if cat:
            website.category = cat
            changes.append(f'category -> {cat.name}')

    if 'subcategory' in request.data:
        website.subcategory = str(request.data.get('subcategory') or '').strip()[:120]

    if 'short_description' in request.data:
        website.short_description = str(request.data.get('short_description') or '').strip()[:260]

    if 'country' in request.data:
        website.country = str(request.data.get('country') or '').strip()[:100]

    if 'is_verified' in request.data:
        website.is_verified = bool(request.data.get('is_verified'))
        changes.append(f'verified -> {website.is_verified}')

    if 'is_featured' in request.data:
        website.is_featured = bool(request.data.get('is_featured'))
        changes.append(f'featured -> {website.is_featured}')

    website.save()
    if changes:
        _log_admin_action(
            request.user,
            'website_updated',
            'Website',
            website.id,
            f'Updated "{website.name}": {", ".join(changes)}',
        )

    return Response(
        {
            'id': website.id,
            'status': website.status,
            'is_verified': website.is_verified,
            'is_featured': website.is_featured,
            'admin_feedback': website.admin_feedback,
        }
    )


@api_view(['GET'])
@permission_classes([IsExclusiveOwner])
def admin_users_list_view(request):
    qs = User.objects.select_related('profile').annotate(
        submissions_count=Count('submitted_websites', distinct=True),
        approved_count=Count(
            'submitted_websites',
            filter=Q(submitted_websites__status=Website.Status.APPROVED),
            distinct=True,
        ),
        reviews_count=Count('reviews', filter=Q(reviews__is_deleted=False), distinct=True),
    )

    q = (request.query_params.get('q') or '').strip()
    if q:
        qs = qs.filter(
            Q(username__icontains=q)
            | Q(email__icontains=q)
            | Q(profile__full_name__icontains=q)
        )

    role_filter = (request.query_params.get('role') or '').strip()
    if role_filter == 'owner':
        qs = qs.filter(profile__role__in=['owner', 'primary_owner', 'secondary_owner'])
    elif role_filter in ('user', 'primary_owner', 'secondary_owner'):
        qs = qs.filter(profile__role=role_filter)

    status_filter = (request.query_params.get('status') or '').strip()
    if status_filter == 'active':
        qs = qs.filter(is_active=True)
    elif status_filter == 'suspended':
        qs = qs.filter(is_active=False)

    sort_key = request.query_params.get('sort', 'newest')
    sort_map = {
        'newest': '-date_joined',
        'oldest': 'date_joined',
        'name': 'username',
        'submissions': '-submissions_count',
    }
    qs = qs.order_by(sort_map.get(sort_key, '-date_joined'))[:150]

    results = []
    for u in qs:
        prof = getattr(u, 'profile', None)
        avatar_url = None
        if prof:
            if prof.avatar:
                avatar_url = request.build_absolute_uri(prof.avatar.url)
            elif prof.avatar_url:
                avatar_url = prof.avatar_url
        results.append(
            {
                'id': u.id,
                'username': u.username,
                'email': u.email,
                'full_name': prof.full_name if prof else '',
                'bio': prof.bio if prof else '',
                'avatar_url': avatar_url,
                'role': prof.role if prof else 'user',
                'auth_provider': prof.auth_provider if prof else 'local',
                'email_verified': prof.email_verified if prof else False,
                'is_active': u.is_active,
                'is_staff': u.is_staff,
                'submissions_count': u.submissions_count,
                'approved_count': u.approved_count,
                'reviews_count': u.reviews_count,
                'date_joined': u.date_joined,
            }
        )
    return Response({'results': results})


@api_view(['GET', 'PATCH'])
@permission_classes([require_owner_permission('manage_users')])
@parser_classes([JSONParser, MultiPartParser, FormParser])
def admin_user_update_view(request, user_id):
    target = get_object_or_404(User, pk=user_id)
    profile, _ = UserProfile.objects.get_or_create(
        user=target, defaults={'full_name': target.username}
    )

    if request.method == 'GET':
        avatar_url = profile.avatar_url or None
        if profile.avatar:
            avatar_url = request.build_absolute_uri(profile.avatar.url)

        submissions_qs = Website.objects.filter(submitted_by=target).select_related('category').order_by('-created_at')
        submissions = [
            {
                'id': w.id,
                'name': w.name,
                'slug': w.slug,
                'url': w.url,
                'category_name': w.category.name,
                'status': w.status,
                'created_at': w.created_at,
            }
            for w in submissions_qs
        ]
        reviews = [
            {
                'id': r.id,
                'website_name': r.website.name,
                'website_slug': r.website.slug,
                'rating': r.rating,
                'title': r.title,
                'body': r.body,
                'created_at': r.created_at,
            }
            for r in Review.objects.filter(user=target, is_deleted=False).select_related('website').order_by('-created_at')
        ]
        bookmarks = [
            {
                'id': b.website.id,
                'name': b.website.name,
                'slug': b.website.slug,
                'category_name': b.website.category.name,
            }
            for b in Bookmark.objects.filter(user=target).select_related('website__category').order_by('-created_at')
        ]
        recent_activity = [
            {
                'website_name': rv.website.name,
                'website_slug': rv.website.slug,
                'viewed_at': rv.viewed_at,
            }
            for rv in UserRecentlyViewed.objects.filter(user=target).select_related('website').order_by('-viewed_at')[:10]
        ]
        audit_logs = [
            {
                'id': log.id,
                'field_name': log.field_name,
                'previous_value': log.previous_value,
                'new_value': log.new_value,
                'owner_username': log.owner_user.username if log.owner_user else 'owner',
                'created_at': log.created_at,
            }
            for log in UserChangeAuditLog.objects.filter(target_user=target).select_related('owner_user')[:30]
        ]

        return Response(
            {
                'user': {
                    'id': target.id,
                    'username': target.username,
                    'email': target.email,
                    'full_name': profile.full_name,
                    'bio': profile.bio,
                    'avatar_url': avatar_url,
                    'role': profile.role,
                    'auth_provider': profile.auth_provider,
                    'email_verified': profile.email_verified,
                    'is_active': target.is_active,
                    'date_joined': target.date_joined,
                },
                'submission_stats': {
                    'total': len(submissions),
                    'approved': sum(1 for s in submissions if s['status'] == Website.Status.APPROVED),
                    'pending': sum(1 for s in submissions if s['status'] == Website.Status.PENDING),
                    'rejected': sum(1 for s in submissions if s['status'] == Website.Status.REJECTED),
                },
                'submissions': submissions,
                'reviews': reviews,
                'bookmarks': bookmarks,
                'recent_activity': recent_activity,
                'audit_logs': audit_logs,
            }
        )

    # PATCH: Enforce owner hierarchy protection
    if not is_primary_owner(request.user) and profile.role in (
        UserProfile.Role.PRIMARY_OWNER,
        UserProfile.Role.SECONDARY_OWNER,
        UserProfile.Role.OWNER,
    ):
        record_security_event(
            request=request,
            severity=SecurityEvent.Severity.HIGH,
            event_type='unauthorized_primary_owner_access',
            endpoint=request.path,
            user_identifier=request.user.username,
            description=(
                f'Secondary Owner @{request.user.username} attempted to modify '
                f'owner account @{target.username}.'
            ),
            action_taken='Blocked request with HTTP 403 Forbidden.',
        )
        return Response(
            {'detail': 'Secondary Owners cannot modify owner accounts.'},
            status=status.HTTP_403_FORBIDDEN,
        )

    if target.id == request.user.id and request.data.get('is_active') is False:
        return Response(
            {'detail': 'You cannot suspend your own owner account.'},
            status=status.HTTP_400_BAD_REQUEST,
        )

    # Exclusive owner constraint: never allow promoting another user or modifying password/role
    if 'role' in request.data or 'is_staff' in request.data or 'password' in request.data:
        return Response(
            {'detail': 'Role and password fields cannot be modified here.'},
            status=status.HTTP_400_BAD_REQUEST,
        )

    changes = []

    if 'full_name' in request.data:
        new_name = str(request.data.get('full_name') or '').strip()[:150]
        if not new_name:
            return Response({'detail': 'Full name cannot be empty.'}, status=status.HTTP_400_BAD_REQUEST)
        if new_name != profile.full_name:
            changes.append(('full_name', profile.full_name, new_name))
            profile.full_name = new_name

    if 'username' in request.data:
        new_username = str(request.data.get('username') or '').strip()
        if len(new_username) < 3 or len(new_username) > 150:
            return Response({'detail': 'Username must be between 3 and 150 characters.'}, status=status.HTTP_400_BAD_REQUEST)
        if User.objects.filter(username__iexact=new_username).exclude(pk=target.pk).exists():
            return Response({'detail': 'This username is already taken.'}, status=status.HTTP_400_BAD_REQUEST)
        if new_username != target.username:
            changes.append(('username', target.username, new_username))
            target.username = new_username
            target.save(update_fields=['username'])

    if 'bio' in request.data:
        new_bio = str(request.data.get('bio') or '').strip()[:500]
        if new_bio != profile.bio:
            changes.append(('bio', profile.bio, new_bio))
            profile.bio = new_bio

    avatar = request.FILES.get('avatar')
    if avatar is not None:
        if avatar.size > 2 * 1024 * 1024:
            return Response({'detail': 'Avatar image must be 2 MB or smaller.'}, status=status.HTTP_400_BAD_REQUEST)
        try:
            img = Image.open(avatar)
            img.verify()
        except Exception:
            return Response({'detail': 'Uploaded file is not a valid image.'}, status=status.HTTP_400_BAD_REQUEST)
        avatar.seek(0)
        old_avatar = profile.avatar.name if profile.avatar else (profile.avatar_url or 'none')
        profile.avatar = avatar
        changes.append(('avatar', old_avatar, avatar.name))

    if 'is_active' in request.data:
        if target.id == request.user.id:
            return Response(
                {'detail': 'You cannot deactivate the exclusive owner account.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        new_active = str(request.data.get('is_active')).lower() in ('1', 'true', 'yes') if isinstance(request.data.get('is_active'), str) else bool(request.data.get('is_active'))
        if new_active != target.is_active:
            changes.append(('is_active', str(target.is_active), str(new_active)))
            target.is_active = new_active
            target.save(update_fields=['is_active'])

    profile.save()

    for field_name, prev_val, next_val in changes:
        UserChangeAuditLog.objects.create(
            target_user=target,
            owner_user=request.user,
            field_name=field_name,
            previous_value=prev_val[:500],
            new_value=next_val[:500],
        )

    if changes:
        changed_fields = ', '.join(c[0] for c in changes)
        _log_admin_action(
            request.user,
            'user_profile_edited',
            'User',
            target.id,
            f'Edited @{target.username} profile fields: {changed_fields}',
        )
        UserNotification.objects.create(
            user=target,
            title='Profile Updated by LinkSPOT Administration',
            message=f'Your profile details ({changed_fields}) were updated by LinkSPOT administration.',
        )

    return Response(
        {
            'id': target.id,
            'username': target.username,
            'full_name': profile.full_name,
            'bio': profile.bio,
            'is_active': target.is_active,
            'changes_recorded': len(changes),
        }
    )


@api_view(['GET'])
@permission_classes([IsExclusiveOwner])
def admin_user_audit_logs_view(request):
    logs = (
        UserChangeAuditLog.objects.select_related('target_user', 'owner_user')
        .order_by('-created_at')[:100]
    )
    return Response(
        {
            'results': [
                {
                    'id': log.id,
                    'target_username': log.target_user.username,
                    'target_email': log.target_user.email,
                    'owner_username': log.owner_user.username if log.owner_user else 'owner',
                    'field_name': log.field_name,
                    'previous_value': log.previous_value,
                    'new_value': log.new_value,
                    'created_at': log.created_at,
                }
                for log in logs
            ]
        }
    )


@api_view(['GET'])
@permission_classes([require_owner_permission('manage_reviews')])
def admin_reviews_list_view(request):
    reviews = (
        Review.objects.filter(is_deleted=False)
        .select_related('website', 'user')
        .order_by('-created_at')[:150]
    )
    return Response(
        {
            'results': [
                {
                    'id': r.id,
                    'website_name': r.website.name,
                    'website_slug': r.website.slug,
                    'author_username': r.user.username,
                    'rating': r.rating,
                    'title': r.title,
                    'body': r.body,
                    'created_at': r.created_at,
                }
                for r in reviews
            ]
        }
    )


@api_view(['DELETE'])
@permission_classes([require_owner_permission('manage_reviews')])
def admin_review_delete_view(request, review_id):
    review = get_object_or_404(Review, pk=review_id, is_deleted=False)
    review.is_deleted = True
    review.save(update_fields=['is_deleted'])
    _log_admin_action(
        request.user,
        'review_removed',
        'Review',
        review.id,
        f'Moderated review #{review.id} on "{review.website.name}"',
    )
    return Response({'detail': 'Review removed.'})


@api_view(['GET'])
@permission_classes([require_owner_permission('manage_reports')])
def admin_reports_list_view(request):
    reports = (
        WebsiteReport.objects.select_related('website', 'reporter', 'review')
        .order_by('-created_at')[:150]
    )
    return Response(
        {
            'results': [
                {
                    'id': rep.id,
                    'website_id': rep.website.id,
                    'website_name': rep.website.name,
                    'review_id': rep.review_id,
                    'reporter': rep.reporter.username if rep.reporter else 'Anonymous',
                    'reason': rep.reason,
                    'details': rep.details,
                    'status': rep.status,
                    'created_at': rep.created_at,
                }
                for rep in reports
            ]
        }
    )


@api_view(['PATCH'])
@permission_classes([require_owner_permission('manage_reports')])
def admin_report_update_view(request, report_id):
    rep = get_object_or_404(WebsiteReport, pk=report_id)
    new_status = request.data.get('status')
    if new_status not in {c[0] for c in WebsiteReport.Status.choices}:
        return Response({'detail': 'Invalid status.'}, status=status.HTTP_400_BAD_REQUEST)
    rep.status = new_status
    rep.save(update_fields=['status'])
    _log_admin_action(
        request.user,
        'report_updated',
        'WebsiteReport',
        rep.id,
        f'Marked report #{rep.id} on "{rep.website.name}" as {new_status}',
    )
    return Response({'id': rep.id, 'status': rep.status})


@api_view(['GET', 'POST'])
@permission_classes([require_owner_permission('manage_categories')])
def admin_categories_view(request):
    if request.method == 'GET':
        cats = Category.objects.annotate(
            website_count=Count('websites', distinct=True)
        ).order_by('display_order', 'name')
        return Response(
            {
                'results': [
                    {
                        'id': c.id,
                        'name': c.name,
                        'slug': c.slug,
                        'icon_name': c.icon_name,
                        'is_active': c.is_active,
                        'website_count': c.website_count,
                    }
                    for c in cats
                ]
            }
        )

    name = (request.data.get('name') or '').strip()
    if not name:
        return Response({'detail': 'Category name is required.'}, status=status.HTTP_400_BAD_REQUEST)
    slug = slugify(name)
    if Category.objects.filter(Q(name__iexact=name) | Q(slug=slug)).exists():
        return Response({'detail': 'Category already exists.'}, status=status.HTTP_400_BAD_REQUEST)

    cat = Category.objects.create(
        name=name,
        slug=slug,
        description=(request.data.get('description') or '').strip(),
        icon_name=(request.data.get('icon_name') or 'Globe').strip(),
    )
    _log_admin_action(
        request.user,
        'category_created',
        'Category',
        cat.id,
        f'Created category "{cat.name}"',
    )
    return Response({'id': cat.id, 'name': cat.name, 'slug': cat.slug}, status=status.HTTP_201_CREATED)


@api_view(['GET'])
@permission_classes([require_owner_permission('view_security')])
def admin_security_events_view(request):
    qs = SecurityEvent.objects.all()
    severity = (request.query_params.get('severity') or '').strip()
    if severity:
        qs = qs.filter(severity=severity)
    q = (request.query_params.get('q') or '').strip()
    if q:
        qs = qs.filter(
            Q(event_type__icontains=q)
            | Q(endpoint__icontains=q)
            | Q(description__icontains=q)
            | Q(event_id__icontains=q)
        )

    counts = {
        'total': SecurityEvent.objects.count(),
        'low': SecurityEvent.objects.filter(severity=SecurityEvent.Severity.LOW).count(),
        'medium': SecurityEvent.objects.filter(severity=SecurityEvent.Severity.MEDIUM).count(),
        'high': SecurityEvent.objects.filter(severity=SecurityEvent.Severity.HIGH).count(),
        'unresolved': SecurityEvent.objects.filter(
            status=SecurityEvent.Status.UNRESOLVED
        ).count(),
        'alerts_sent': SecurityEvent.objects.filter(alert_sent=True).count(),
    }

    events = [
        {
            'id': ev.id,
            'event_id': ev.event_id,
            'severity': ev.severity,
            'event_type': ev.event_type,
            'endpoint': ev.endpoint,
            'source_ip_hash': ev.source_ip_hash,
            'user_identifier': ev.user_identifier,
            'description': ev.description,
            'action_taken': ev.action_taken,
            'alert_sent': ev.alert_sent,
            'alert_status': ev.alert_status,
            'status': ev.status,
            'owner_notes': ev.owner_notes,
            'created_at': ev.created_at,
        }
        for ev in qs[:100]
    ]
    return Response({'counts': counts, 'results': events})


@api_view(['PATCH'])
@permission_classes([IsPrimaryOwner])
def admin_security_event_update_view(request, event_pk):
    ev = get_object_or_404(SecurityEvent, pk=event_pk)
    new_status = request.data.get('status')
    if new_status in {c[0] for c in SecurityEvent.Status.choices}:
        ev.status = new_status
    if 'owner_notes' in request.data:
        ev.owner_notes = str(request.data.get('owner_notes') or '').strip()[:1500]
    ev.save()

    _log_admin_action(
        request.user,
        'security_event_updated',
        'SecurityEvent',
        ev.id,
        f'Updated security incident {ev.event_id} -> {ev.status}',
    )
    return Response({'id': ev.id, 'status': ev.status, 'owner_notes': ev.owner_notes})
