from django.db.models import Avg, Count, Q
from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response

from .models import (
    Bookmark,
    ContactMessage,
    Review,
    UserRecentlyViewed,
    Website,
    WebsiteReport,
)
from .serializers import WebsiteCardSerializer


def _serialize_review(review, request_user=None):
    is_owner = bool(request_user and request_user.is_authenticated and review.user_id == request_user.id)
    full_name = ''
    if hasattr(review.user, 'profile'):
        full_name = review.user.profile.full_name
    return {
        'id': review.id,
        'author_username': review.user.username,
        'author_name': full_name or review.user.username,
        'rating': review.rating,
        'title': review.title,
        'body': review.body,
        'is_owner': is_owner,
        'created_at': review.created_at,
        'updated_at': review.updated_at,
    }


@api_view(['GET'])
@permission_classes([AllowAny])
def website_detail_view(request, slug):
    qs = Website.objects.select_related('category', 'submitted_by').annotate(
        average_rating=Avg('reviews__rating', filter=Q(reviews__is_deleted=False)),
        review_count=Count('reviews', filter=Q(reviews__is_deleted=False), distinct=True),
    )
    website = get_object_or_404(qs, slug=slug)

    if website.status != Website.Status.APPROVED:
        is_allowed = request.user.is_authenticated and (
            request.user.is_staff or website.submitted_by_id == request.user.id
        )
        if not is_allowed:
            return Response({'detail': 'Website not found.'}, status=status.HTTP_404_NOT_FOUND)

    if request.user.is_authenticated and website.status == Website.Status.APPROVED:
        UserRecentlyViewed.objects.update_or_create(
            user=request.user,
            website=website,
            defaults={},
        )

    review_sort = request.query_params.get('review_sort', 'newest')
    order_by = {
        'newest': '-created_at',
        'oldest': 'created_at',
        'highest_rated': '-rating',
    }.get(review_sort, '-created_at')

    reviews_qs = (
        Review.objects.filter(website=website, is_deleted=False)
        .select_related('user', 'user__profile')
        .order_by(order_by, '-created_at')
    )
    reviews = [_serialize_review(r, request.user) for r in reviews_qs]

    dist_rows = (
        Review.objects.filter(website=website, is_deleted=False)
        .values('rating')
        .annotate(total=Count('id'))
    )
    rating_distribution = {str(star): 0 for star in range(1, 6)}
    for row in dist_rows:
        rating_distribution[str(row['rating'])] = row['total']

    is_bookmarked = False
    if request.user.is_authenticated:
        is_bookmarked = Bookmark.objects.filter(user=request.user, website=website).exists()

    similar_qs = (
        Website.objects.filter(
            status=Website.Status.APPROVED,
            category=website.category,
        )
        .exclude(pk=website.pk)
        .select_related('category')
        .annotate(
            average_rating=Avg('reviews__rating', filter=Q(reviews__is_deleted=False)),
            review_count=Count('reviews', filter=Q(reviews__is_deleted=False), distinct=True),
        )
        .order_by('-average_rating', '-outbound_clicks_count')[:3]
    )

    ctx = {'request': request}
    card_data = WebsiteCardSerializer(website, context=ctx).data
    return Response(
        {
            **card_data,
            'url': website.url,
            'detailed_description': website.detailed_description,
            'target_audience': website.target_audience,
            'features': website.features or [],
            'additional_info': website.additional_info,
            'status': website.status,
            'is_bookmarked': is_bookmarked,
            'rating_distribution': rating_distribution,
            'reviews': reviews,
            'similar_websites': WebsiteCardSerializer(similar_qs, many=True, context=ctx).data,
        }
    )


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def create_review_view(request, slug):
    website = get_object_or_404(Website, slug=slug, status=Website.Status.APPROVED)

    if Review.objects.filter(website=website, user=request.user, is_deleted=False).exists():
        return Response(
            {'detail': 'You have already reviewed this website. You can edit your existing review.'},
            status=status.HTTP_400_BAD_REQUEST,
        )

    try:
        rating = int(request.data.get('rating', 0))
    except (TypeError, ValueError):
        rating = 0

    title = (request.data.get('title') or '').strip()
    body = (request.data.get('body') or '').strip()

    if rating < 1 or rating > 5:
        return Response({'detail': 'Rating must be between 1 and 5.'}, status=status.HTTP_400_BAD_REQUEST)
    if not title or len(title) > 150:
        return Response({'detail': 'Review title is required (max 150 chars).'}, status=status.HTTP_400_BAD_REQUEST)
    if not body or len(body) < 10:
        return Response({'detail': 'Review feedback must be at least 10 characters.'}, status=status.HTTP_400_BAD_REQUEST)

    review = Review.objects.create(
        website=website,
        user=request.user,
        rating=rating,
        title=title,
        body=body[:3000],
    )
    return Response(_serialize_review(review, request.user), status=status.HTTP_201_CREATED)


@api_view(['PATCH', 'DELETE'])
@permission_classes([IsAuthenticated])
def manage_review_view(request, review_id):
    review = get_object_or_404(Review, pk=review_id, is_deleted=False)
    if review.user_id != request.user.id and not request.user.is_staff:
        return Response({'detail': 'You can only modify your own review.'}, status=status.HTTP_403_FORBIDDEN)

    if request.method == 'DELETE':
        review.is_deleted = True
        review.save(update_fields=['is_deleted'])
        return Response({'detail': 'Review deleted.'})

    rating = request.data.get('rating', review.rating)
    try:
        rating = int(rating)
    except (TypeError, ValueError):
        return Response({'detail': 'Invalid rating.'}, status=status.HTTP_400_BAD_REQUEST)

    if rating < 1 or rating > 5:
        return Response({'detail': 'Rating must be between 1 and 5.'}, status=status.HTTP_400_BAD_REQUEST)

    title = (request.data.get('title') or review.title).strip()
    body = (request.data.get('body') or review.body).strip()
    if not title or not body:
        return Response({'detail': 'Title and feedback are required.'}, status=status.HTTP_400_BAD_REQUEST)

    review.rating = rating
    review.title = title[:150]
    review.body = body[:3000]
    review.save()
    return Response(_serialize_review(review, request.user))


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def toggle_bookmark_view(request, slug):
    website = get_object_or_404(Website, slug=slug, status=Website.Status.APPROVED)
    existing = Bookmark.objects.filter(user=request.user, website=website).first()
    if existing:
        existing.delete()
        bookmarked = False
    else:
        Bookmark.objects.create(user=request.user, website=website)
        bookmarked = True

    return Response(
        {
            'bookmarked': bookmarked,
            'saved_count': Bookmark.objects.filter(user=request.user).count(),
        }
    )


@api_view(['POST'])
@permission_classes([AllowAny])
def create_report_view(request):
    website_id = request.data.get('website_id')
    review_id = request.data.get('review_id')
    reason = (request.data.get('reason') or WebsiteReport.Reason.OTHER).strip()
    details = (request.data.get('details') or '').strip()

    website = get_object_or_404(Website, pk=website_id)
    review = None
    if review_id:
        review = get_object_or_404(Review, pk=review_id, website=website)

    valid_reasons = {c[0] for c in WebsiteReport.Reason.choices}
    if reason not in valid_reasons:
        reason = WebsiteReport.Reason.OTHER

    WebsiteReport.objects.create(
        website=website,
        review=review,
        reporter=request.user if request.user.is_authenticated else None,
        reason=reason,
        details=details[:1500],
    )
    return Response(
        {'detail': 'Report submitted. Our moderation team will review it.'},
        status=status.HTTP_201_CREATED,
    )


@api_view(['POST'])
@permission_classes([AllowAny])
def contact_submit_view(request):
    name = (request.data.get('name') or '').strip()
    email = (request.data.get('email') or '').strip()
    subject = (request.data.get('subject') or '').strip()
    message = (request.data.get('message') or '').strip()

    if not name or not email or '@' not in email or not subject or len(message) < 10:
        return Response(
            {'detail': 'Please fill out name, valid email, subject, and a message (min 10 chars).'},
            status=status.HTTP_400_BAD_REQUEST,
        )

    ContactMessage.objects.create(
        name=name[:120],
        email=email,
        subject=subject[:200],
        message=message[:3000],
    )
    return Response(
        {'detail': 'Thank you! Your message has been received by the LinkSpot team.'},
        status=status.HTTP_201_CREATED,
    )
