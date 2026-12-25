from datetime import timedelta
from django.db.models import Avg, Count, F, Q
from django.utils import timezone
from rest_framework import generics
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from .models import Category, Website
from .serializers import CategorySerializer, WebsiteCardSerializer


def get_approved_websites_queryset():
    return (
        Website.objects.filter(status=Website.Status.APPROVED, is_demo=False)
        .select_related('category')
        .annotate(
            average_rating=Avg(
                'reviews__rating',
                filter=Q(reviews__is_deleted=False),
            ),
            review_count=Count(
                'reviews',
                filter=Q(reviews__is_deleted=False),
                distinct=True,
            ),
        )
    )


@api_view(['GET'])
@permission_classes([AllowAny])
def health_check(request):
    return Response({'status': 'ok', 'service': 'linkspot-api'})


class CategoryListView(generics.ListAPIView):
    permission_classes = [AllowAny]
    serializer_class = CategorySerializer
    pagination_class = None

    def get_queryset(self):
        return (
            Category.objects.filter(is_active=True)
            .annotate(
                website_count=Count(
                    'websites',
                    filter=Q(
                        websites__status=Website.Status.APPROVED,
                        websites__is_demo=False,
                    ),
                    distinct=True,
                )
            )
            .order_by('display_order', 'name')
        )


@api_view(['GET'])
@permission_classes([AllowAny])
def homepage_sections(request):
    base_qs = get_approved_websites_queryset()
    ctx = {'request': request}
    recently_added = base_qs.order_by('-approved_at', '-created_at')[:9]

    return Response(
        {
            'has_demo_data': False,
            'recently_added': WebsiteCardSerializer(recently_added, many=True, context=ctx).data,
        }
    )


class WebsiteExploreListView(generics.ListAPIView):
    permission_classes = [AllowAny]
    serializer_class = WebsiteCardSerializer

    SORT_MAP = {
        'recently_added': ['-approved_at', '-created_at'],
        'oldest': ['approved_at', 'created_at'],
        'highest_rated': [F('average_rating').desc(nulls_last=True), '-review_count', '-created_at'],
        'lowest_rated': [F('average_rating').asc(nulls_last=True), 'review_count', '-created_at'],
        'most_reviewed': ['-review_count', F('average_rating').desc(nulls_last=True), '-created_at'],
        'alpha_asc': ['name'],
        'alpha_desc': ['-name'],
        'most_visited': ['-outbound_clicks_count', '-created_at'],
    }

    def get_queryset(self):
        qs = get_approved_websites_queryset()
        params = self.request.query_params

        q = (params.get('q') or '').strip()
        if q:
            qs = qs.filter(
                Q(name__icontains=q)
                | Q(domain__icontains=q)
                | Q(short_description__icontains=q)
                | Q(detailed_description__icontains=q)
                | Q(category__name__icontains=q)
                | Q(subcategory__icontains=q)
                | Q(target_audience__icontains=q)
            )

        categories = params.get('category', '').strip()
        if categories:
            slugs = [c.strip() for c in categories.split(',') if c.strip()]
            if slugs:
                qs = qs.filter(category__slug__in=slugs)

        country = (params.get('country') or '').strip()
        if country:
            qs = qs.filter(country__iexact=country)

        rating_filter = (params.get('rating') or '').strip()
        if rating_filter == 'not_rated':
            qs = qs.filter(review_count=0)
        elif rating_filter == '4.5-5':
            qs = qs.filter(average_rating__gte=4.5)
        elif rating_filter == '4-4.5':
            qs = qs.filter(average_rating__gte=4.0, average_rating__lt=4.5)
        elif rating_filter == '3-4':
            qs = qs.filter(average_rating__gte=3.0, average_rating__lt=4.0)
        elif rating_filter == '2-3':
            qs = qs.filter(average_rating__gte=2.0, average_rating__lt=3.0)
        elif rating_filter == '1-2':
            qs = qs.filter(average_rating__gte=1.0, average_rating__lt=2.0)

        if params.get('verified') == 'true':
            qs = qs.filter(is_verified=True)
        if params.get('recent') == 'true':
            qs = qs.filter(created_at__gte=timezone.now() - timedelta(days=30))
        if params.get('most_reviewed') == 'true':
            qs = qs.filter(review_count__gt=0)
        if params.get('free_service') == 'true':
            qs = qs.filter(is_free_service=True)
        if params.get('online_shopping') == 'true':
            qs = qs.filter(is_online_shopping=True)
        if params.get('international') == 'true':
            qs = qs.filter(is_international=True)
        if params.get('regional') == 'true':
            qs = qs.filter(is_international=False)

        audience = (params.get('audience') or '').strip().lower()
        if audience == 'men':
            qs = qs.filter(
                Q(subcategory__iexact='Men')
                | Q(subcategory__istartswith="Men's")
                | Q(subcategory__istartswith='Men ')
                | (Q(target_audience__istartswith='Men') & ~Q(target_audience__icontains='Women'))
            )
        elif audience == 'women':
            qs = qs.filter(
                Q(subcategory__iexact='Women')
                | Q(subcategory__istartswith="Women's")
                | Q(subcategory__istartswith='Women ')
                | Q(subcategory__icontains="Women's")
                | Q(target_audience__icontains='Women')
            )
        elif audience == 'children':
            qs = qs.filter(
                Q(subcategory__iexact='Children')
                | Q(subcategory__istartswith='Children')
                | Q(subcategory__icontains='Kids')
                | Q(subcategory__icontains='Child')
                | Q(target_audience__icontains='Children')
                | Q(target_audience__icontains='Kids')
            )

        subcategory = (params.get('subcategory') or '').strip()
        if subcategory:
            qs = qs.filter(subcategory__iexact=subcategory)

        sort_key = params.get('sort', 'recently_added')
        order_fields = self.SORT_MAP.get(sort_key, self.SORT_MAP['recently_added'])

        return qs.order_by(*order_fields)

    def list(self, request, *args, **kwargs):
        response = super().list(request, *args, **kwargs)
        countries = (
            Website.objects.filter(status=Website.Status.APPROVED, is_demo=False)
            .values_list('country', flat=True)
            .distinct()
            .order_by('country')
        )
        response.data['available_countries'] = list(countries)
        return response
