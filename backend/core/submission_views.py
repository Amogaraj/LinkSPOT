import ipaddress
import json
from urllib.parse import urlparse

from django.db.models import Q
from PIL import Image
from rest_framework import status
from rest_framework.decorators import api_view, parser_classes, permission_classes
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from .models import Category, SecurityEvent, Website
from .security_monitor import record_security_event


def validate_safe_http_url(raw_url: str):
    """Validates that a URL uses HTTP/HTTPS and does not target local/private hosts."""
    url = (raw_url or '').strip()
    if not url:
        return None, 'Website URL is required.'
    parsed = urlparse(url)
    if parsed.scheme.lower() not in ('http', 'https'):
        return None, 'Only HTTP and HTTPS URLs are allowed.'
    if not parsed.netloc or '.' not in parsed.netloc:
        return None, 'Please enter a valid domain name (e.g. https://example.com).'

    hostname = (parsed.hostname or '').lower()
    if hostname in ('localhost', '127.0.0.1', '0.0.0.0', '::1'):
        return None, 'Localhost URLs are not allowed.'
    try:
        ip = ipaddress.ip_address(hostname)
        if ip.is_private or ip.is_loopback or ip.is_reserved or ip.is_link_local:
            return None, 'Private or internal network IP addresses are not allowed.'
    except ValueError:
        pass  # Regular domain name

    normalized_domain = hostname.lstrip('www.')
    return normalized_domain, None


def _validate_image_file(file_obj, label: str, max_mb: int = 3):
    if file_obj.size > max_mb * 1024 * 1024:
        return f'{label} must be {max_mb} MB or smaller.'
    try:
        img = Image.open(file_obj)
        img.verify()
    except Exception:
        return f'{label} must be a valid image file (PNG, JPG, WebP).'
    file_obj.seek(0)
    return None


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def check_duplicate_website(request):
    raw_url = request.query_params.get('url', '')
    domain, err = validate_safe_http_url(raw_url)
    if err:
        return Response({'valid': False, 'duplicate': False, 'detail': err})

    exists = Website.objects.filter(
        domain__iexact=domain,
        status__in=[Website.Status.APPROVED, Website.Status.PENDING],
    ).exists()
    return Response(
        {
            'valid': True,
            'duplicate': exists,
            'domain': domain,
            'detail': (
                f'A website with domain "{domain}" is already listed or pending review.'
                if exists
                else 'Domain is available for submission.'
            ),
        }
    )


@api_view(['POST'])
@permission_classes([IsAuthenticated])
@parser_classes([MultiPartParser, FormParser, JSONParser])
def submit_website_view(request):
    data = request.data
    errors = {}

    name = (data.get('name') or '').strip()
    raw_url = (data.get('url') or '').strip()
    category_id = data.get('category_id')
    subcategory = (data.get('subcategory') or '').strip()[:120]
    short_description = (data.get('short_description') or '').strip()
    detailed_description = (data.get('detailed_description') or '').strip()
    country = (data.get('country') or '').strip()
    target_audience = (data.get('target_audience') or '').strip()
    additional_info = (data.get('additional_info') or '').strip()

    if not name or len(name) < 2:
        errors['name'] = 'Website name must be at least 2 characters.'
    elif len(name) > 150:
        errors['name'] = 'Website name cannot exceed 150 characters.'

    domain, url_err = validate_safe_http_url(raw_url)
    if url_err:
        errors['url'] = url_err
        record_security_event(
            request=request,
            severity=SecurityEvent.Severity.MEDIUM,
            event_type='unsafe_url_submission',
            endpoint=request.path,
            user_identifier=request.user.username,
            description=f'Rejected unsafe website submission URL ({url_err}).',
            action_taken='Blocked submission with HTTP 400 Bad Request.',
        )
    elif Website.objects.filter(
        Q(domain__iexact=domain) | Q(url__iexact=raw_url),
        status__in=[Website.Status.APPROVED, Website.Status.PENDING],
    ).exists():
        errors['url'] = f'A website with domain "{domain}" is already listed or pending review.'

    category = None
    if not category_id:
        errors['category_id'] = 'Please select a category.'
    else:
        category = Category.objects.filter(pk=category_id, is_active=True).first()
        if not category:
            errors['category_id'] = 'Selected category does not exist.'

    if not short_description:
        errors['short_description'] = 'Short description is required.'
    elif len(short_description) > 260:
        errors['short_description'] = 'Short description cannot exceed 260 characters.'

    if not detailed_description or len(detailed_description) < 20:
        errors['detailed_description'] = 'Detailed description must be at least 20 characters.'
    elif len(detailed_description) > 3000:
        errors['detailed_description'] = 'Detailed description cannot exceed 3000 characters.'

    if not country:
        errors['country'] = 'Country or region is required.'

    logo = request.FILES.get('logo')
    thumbnail = request.FILES.get('thumbnail')
    if logo:
        logo_err = _validate_image_file(logo, 'Website logo')
        if logo_err:
            errors['logo'] = logo_err
    if thumbnail:
        thumb_err = _validate_image_file(thumbnail, 'Website thumbnail')
        if thumb_err:
            errors['thumbnail'] = thumb_err

    # Parse features safely
    raw_features = data.get('features', '[]')
    features = []
    if isinstance(raw_features, list):
        features = [str(f).strip()[:80] for f in raw_features if str(f).strip()][:12]
    elif isinstance(raw_features, str):
        try:
            parsed = json.loads(raw_features)
            if isinstance(parsed, list):
                features = [str(f).strip()[:80] for f in parsed if str(f).strip()][:12]
        except json.JSONDecodeError:
            features = [f.strip()[:80] for f in raw_features.split(',') if f.strip()][:12]

    if errors:
        return Response({'errors': errors}, status=status.HTTP_400_BAD_REQUEST)

    def _to_bool(val, default=False):
        if isinstance(val, bool):
            return val
        if isinstance(val, str):
            return val.lower() in ('1', 'true', 'yes', 'on')
        return default

    website = Website.objects.create(
        name=name,
        url=raw_url,
        category=category,
        subcategory=subcategory,
        short_description=short_description,
        detailed_description=detailed_description,
        logo=logo,
        thumbnail=thumbnail,
        country=country,
        target_audience=target_audience[:200],
        features=features,
        additional_info=additional_info[:1500],
        is_free_service=_to_bool(data.get('is_free_service'), True),
        is_online_shopping=_to_bool(data.get('is_online_shopping'), False),
        is_international=_to_bool(data.get('is_international'), True),
        status=Website.Status.PENDING,
        is_verified=False,
        is_featured=False,
        submitted_by=request.user,
    )

    return Response(
        {
            'id': website.id,
            'name': website.name,
            'slug': website.slug,
            'domain': website.domain,
            'status': website.status,
            'message': 'Website submitted successfully! It is now pending administrator approval.',
        },
        status=status.HTTP_201_CREATED,
    )
