from urllib.parse import parse_qsl, urlencode, urlparse, urlunparse

from django.core.management.base import BaseCommand
from django.utils import timezone

from core.management.commands.seed_demo import CATEGORIES
from core.models import Category, Website
from core.submission_views import validate_safe_http_url

TRACKING_PARAMS = {
    'fbclid',
    'gclid',
    'utm_source',
    'utm_medium',
    'utm_campaign',
    'utm_term',
    'utm_content',
    'utm_id',
}


def clean_canonical_url(raw_url: str) -> str:
    parsed = urlparse(raw_url.strip())
    kept_params = [
        (k, v)
        for k, v in parse_qsl(parsed.query, keep_blank_values=False)
        if k.lower() not in TRACKING_PARAMS
    ]
    cleaned = parsed._replace(query=urlencode(kept_params), fragment='')
    return urlunparse(cleaned)


CURATED_WEBSITES = [
    {
        'name': 'Bewakoof',
        'url': 'https://www.bewakoof.com/buy-2-mens-oversized-t-shirts-at-1199?gender=men',
        'category_slug': 'fashion-clothing',
        'subcategory': "Men's Clothing",
        'short_description': "Online fashion store offering men's clothing, oversized T-shirts, and other fashion products.",
        'detailed_description': "Bewakoof is an Indian online fashion store offering men's clothing, oversized T-shirts, casual wear, and contemporary apparel collections.",
        'country': 'India',
        'is_online_shopping': True,
        'is_international': False,
    },
    {
        'name': 'The Grey Weave',
        'url': 'https://www.thegreyweave.com/',
        'category_slug': 'fashion-clothing',
        'subcategory': 'Clothing & Lifestyle',
        'short_description': 'Online fashion and lifestyle shopping website.',
        'detailed_description': 'The Grey Weave is an Indian online fashion and lifestyle shopping destination.',
        'country': 'India',
        'is_online_shopping': True,
        'is_international': False,
    },
    {
        'name': 'Fuel Shoes',
        'url': 'https://fuelshoes.com/collections/final-collection-of-all-men-sandal',
        'category_slug': 'shoes-footwear',
        'subcategory': "Men's Sandals",
        'short_description': "Online footwear store featuring men's sandals and other footwear collections.",
        'detailed_description': "Fuel Shoes is an online footwear store in India featuring men's sandals and curated footwear collections.",
        'country': 'India',
        'is_online_shopping': True,
        'is_international': False,
    },
    {
        'name': 'Redcaard',
        'url': 'https://www.redcaard.com/',
        'category_slug': 'fashion-clothing',
        'subcategory': 'Fashion & Apparel',
        'short_description': 'Online fashion shopping website.',
        'detailed_description': 'Redcaard is an Indian online fashion and apparel shopping website.',
        'country': 'India',
        'is_online_shopping': True,
        'is_international': False,
    },
    {
        'name': 'Next Phase Store',
        'url': 'https://nextphasestore.com/collections/all',
        'category_slug': 'fashion-clothing',
        'subcategory': 'Streetwear',
        'short_description': 'Online store featuring fashion and streetwear collections.',
        'detailed_description': 'Next Phase Store is an online fashion destination featuring streetwear and contemporary apparel collections.',
        'country': 'India',
        'is_online_shopping': True,
        'is_international': False,
    },
    {
        'name': 'Origyn Wear',
        'url': 'https://origynwear.com/',
        'category_slug': 'fashion-clothing',
        'subcategory': 'Apparel',
        'short_description': 'Online clothing and fashion store.',
        'detailed_description': 'Origyn Wear is an online clothing and fashion store based in India.',
        'country': 'India',
        'is_online_shopping': True,
        'is_international': False,
    },
]


class Command(BaseCommand):
    help = 'Adds the curated Indian fashion & footwear websites without duplicates or fake ratings.'

    def handle(self, *args, **options):
        for name, slug, icon_name, description, display_order in CATEGORIES:
            Category.objects.get_or_create(
                slug=slug,
                defaults={
                    'name': name,
                    'icon_name': icon_name,
                    'description': description,
                    'display_order': display_order,
                    'is_active': True,
                },
            )

        now = timezone.now()
        added = 0
        skipped = 0

        for item in CURATED_WEBSITES:
            canonical_url = clean_canonical_url(item['url'])
            domain, err = validate_safe_http_url(canonical_url)
            if err:
                self.stderr.write(self.style.ERROR(f"Invalid URL for {item['name']}: {err}"))
                continue

            category = Category.objects.filter(slug=item['category_slug']).first()
            if not category:
                self.stderr.write(self.style.ERROR(f"Missing category: {item['category_slug']}"))
                continue

            existing = Website.objects.filter(domain__iexact=domain).first()
            if existing:
                # Update subcategory if missing without duplicating
                if not existing.subcategory:
                    existing.subcategory = item['subcategory']
                    existing.save(update_fields=['subcategory'])
                skipped += 1
                continue

            Website.objects.create(
                name=item['name'],
                url=canonical_url,
                original_url=item['url'],
                category=category,
                subcategory=item['subcategory'],
                short_description=item['short_description'],
                detailed_description=item['detailed_description'],
                country=item['country'],
                is_free_service=True,
                is_online_shopping=item['is_online_shopping'],
                is_international=item['is_international'],
                status=Website.Status.APPROVED,
                is_verified=False,
                is_featured=False,
                is_demo=False,
                approved_at=now,
            )
            added += 1

        self.stdout.write(
            self.style.SUCCESS(f'Curated stores complete: {added} added, {skipped} already existed.')
        )
