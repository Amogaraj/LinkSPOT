import hashlib

from django.db.models import F
from django.http import HttpResponseRedirect
from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from .models import Website, WebsiteClick
from .submission_views import validate_safe_http_url


def _record_outbound_click(request, website):
    raw_ip = request.META.get('REMOTE_ADDR', '')
    ip_hash = hashlib.sha256(raw_ip.encode('utf-8')).hexdigest() if raw_ip else ''
    ua = (request.META.get('HTTP_USER_AGENT') or '')[:300]

    WebsiteClick.objects.create(
        website=website,
        user=request.user if request.user.is_authenticated else None,
        ip_hash=ip_hash,
        user_agent=ua,
    )
    Website.objects.filter(pk=website.pk).update(
        outbound_clicks_count=F('outbound_clicks_count') + 1
    )


@api_view(['GET'])
@permission_classes([AllowAny])
def redirect_info_view(request, website_id):
    website = get_object_or_404(
        Website.objects.select_related('category'),
        pk=website_id,
        status=Website.Status.APPROVED,
    )
    domain, err = validate_safe_http_url(website.url)
    if err:
        return Response(
            {'detail': 'Destination URL is invalid or unsafe.'},
            status=status.HTTP_400_BAD_REQUEST,
        )

    logo_url = None
    if website.logo:
        logo_url = request.build_absolute_uri(website.logo.url)
    elif website.logo_url:
        logo_url = website.logo_url

    thumb_url = None
    if website.thumbnail:
        thumb_url = request.build_absolute_uri(website.thumbnail.url)
    elif website.thumbnail_url:
        thumb_url = website.thumbnail_url

    return Response(
        {
            'id': website.id,
            'name': website.name,
            'slug': website.slug,
            'url': website.url,
            'domain': domain,
            'category_name': website.category.name,
            'subcategory': website.subcategory,
            'short_description': website.short_description,
            'detailed_description': website.detailed_description,
            'country': website.country,
            'features': website.features or [],
            'is_verified': website.is_verified,
            'resolved_logo': logo_url,
            'resolved_thumbnail': thumb_url,
        }
    )


@api_view(['POST'])
@permission_classes([AllowAny])
def redirect_proceed_view(request, website_id):
    website = get_object_or_404(
        Website,
        pk=website_id,
        status=Website.Status.APPROVED,
    )
    _domain, err = validate_safe_http_url(website.url)
    if err:
        return Response(
            {'detail': 'Destination URL failed security validation.'},
            status=status.HTTP_400_BAD_REQUEST,
        )

    _record_outbound_click(request, website)
    return Response({'redirect_url': website.url})


@api_view(['GET'])
@permission_classes([AllowAny])
def redirect_http_view(request, website_id):
    website = get_object_or_404(
        Website,
        pk=website_id,
        status=Website.Status.APPROVED,
    )
    _domain, err = validate_safe_http_url(website.url)
    if err:
        return Response(
            {'detail': 'Destination URL failed security validation.'},
            status=status.HTTP_400_BAD_REQUEST,
        )

    _record_outbound_click(request, website)
    return HttpResponseRedirect(website.url)
