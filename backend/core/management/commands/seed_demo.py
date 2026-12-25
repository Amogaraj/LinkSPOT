from django.core.management.base import BaseCommand
from django.utils import timezone
from datetime import timedelta
from django.contrib.auth import get_user_model
from core.models import Category, Review, Website, WebsiteClick

User = get_user_model()

CATEGORIES = [
    ('Fashion & Clothing', 'fashion-clothing', 'Shirt', 'Online boutiques, apparel brands, and trendsetting clothing stores.', 1),
    ('Electronics', 'electronics', 'Cpu', 'Consumer tech retailers, gadgets, audio gear, and hardware stores.', 2),
    ('Shoes & Footwear', 'shoes-footwear', 'Footprints', 'Sneaker hubs, handcrafted leather shoes, and athletic footwear.', 3),
    ('Jewellery', 'jewellery', 'Gem', 'Fine jewellery, artisan rings, watches, and bespoke accessories.', 4),
    ('Beauty & Personal Care', 'beauty-personal-care', 'Sparkles', 'Skincare essentials, clean cosmetics, and grooming platforms.', 5),
    ('Grocery', 'grocery', 'ShoppingBasket', 'Organic food markets, specialty pantries, and rapid grocery delivery.', 6),
    ('Education', 'education', 'GraduationCap', 'Interactive learning platforms, coding academies, and study resources.', 7),
    ('Technology', 'technology', 'Code2', 'Developer tools, cloud platforms, SaaS products, and AI utilities.', 8),
    ('Gaming', 'gaming', 'Gamepad2', 'Indie game storefronts, esports hubs, and gaming communities.', 9),
    ('Travel', 'travel', 'Plane', 'Boutique stays, itinerary planners, and curated travel guides.', 10),
    ('Food & Restaurants', 'food-restaurants', 'UtensilsCrossed', 'Artisanal bakeries, specialty coffee roasters, and restaurant guides.', 11),
    ('Entertainment', 'entertainment', 'Film', 'Independent cinema, music discovery, and digital media platforms.', 12),
    ('Other', 'other', 'Globe', 'Unique communities, niche directories, and helpful everyday tools.', 13),
]

DEMO_WEBSITES = [
    {
        'name': 'Fashion World',
        'url': 'https://example.com/fashion-world',
        'category_slug': 'fashion-clothing',
        'short_description': 'Discover modern fashion collections, seasonal lookbooks, and online clothing products.',
        'detailed_description': 'Fashion World is an online clothing store offering trendy men\'s and women\'s outfits, curated seasonal collections, and everyday essentials with fast nationwide shipping.',
        'country': 'India',
        'target_audience': 'Men & Women Fashion Shoppers',
        'features': ['Online shopping', "Men's & women's fashion", 'Seasonal lookbooks', 'Express delivery'],
        'is_free_service': True,
        'is_online_shopping': True,
        'is_international': False,
        'is_verified': True,
        'is_featured': True,
        'clicks': 420,
        'ratings': [5, 5, 4, 5, 4],
    },
    {
        'name': 'VoltGrid Electronics',
        'url': 'https://example.com/voltgrid',
        'category_slug': 'electronics',
        'short_description': 'Precision audio gear, mechanical keyboards, and creator workstations.',
        'detailed_description': 'VoltGrid Electronics curates studio-grade peripherals, modular desk setups, and smart home hardware for engineers and creators.',
        'country': 'United States',
        'target_audience': 'Creators, Engineers & Tech Enthusiasts',
        'features': ['Hardware specs', '2-year warranty', 'Worldwide shipping'],
        'is_free_service': True,
        'is_online_shopping': True,
        'is_international': True,
        'is_verified': True,
        'is_featured': True,
        'clicks': 515,
        'ratings': [5, 5, 5, 4],
    },
    {
        'name': 'StrideCraft Studio',
        'url': 'https://example.com/stridecraft',
        'category_slug': 'shoes-footwear',
        'short_description': 'Minimalist sneakers and weatherproof everyday footwear built for comfort.',
        'detailed_description': 'StrideCraft Studio designs ergonomic, sustainable footwear using recycled knit uppers and natural rubber outsoles.',
        'country': 'United Kingdom',
        'target_audience': 'Urban Commuters & Runners',
        'features': ['Sustainable materials', 'Size guide', 'Free returns'],
        'is_free_service': True,
        'is_online_shopping': True,
        'is_international': True,
        'is_verified': True,
        'is_featured': False,
        'clicks': 280,
        'ratings': [4, 5, 4],
    },
    {
        'name': 'Lumiere Atelier',
        'url': 'https://example.com/lumiere-atelier',
        'category_slug': 'jewellery',
        'short_description': 'Handcrafted 18k gold vermeil and ethically sourced gemstone jewellery.',
        'detailed_description': 'Lumiere Atelier partners with independent goldsmiths to craft timeless rings, pendants, and heirloom pieces.',
        'country': 'France',
        'target_audience': 'Gift Buyers & Collectors',
        'features': ['Ethically sourced', 'Custom engraving', 'Gift packaging'],
        'is_free_service': True,
        'is_online_shopping': True,
        'is_international': True,
        'is_verified': True,
        'is_featured': True,
        'clicks': 195,
        'ratings': [5, 4, 5],
    },
    {
        'name': 'Botanica Dew',
        'url': 'https://example.com/botanica-dew',
        'category_slug': 'beauty-personal-care',
        'short_description': 'Dermatologist-tested botanical skincare formulated for sensitive skin.',
        'detailed_description': 'Botanica Dew blends cold-pressed plant actives with barrier-repairing ceramides in refillable glass packaging.',
        'country': 'South Korea',
        'target_audience': 'Skincare Enthusiasts',
        'features': ['Cruelty-free', 'Refillable bottles', 'Ingredient transparency'],
        'is_free_service': True,
        'is_online_shopping': True,
        'is_international': True,
        'is_verified': False,
        'is_featured': False,
        'clicks': 160,
        'ratings': [4, 4, 5],
    },
    {
        'name': 'OpenCourse Hub',
        'url': 'https://example.com/opencourse-hub',
        'category_slug': 'education',
        'short_description': 'Free interactive computer science, design, and mathematics courses.',
        'detailed_description': 'OpenCourse Hub offers structured self-paced pathways, interactive sandboxes, and peer-reviewed projects for lifelong learners.',
        'country': 'Canada',
        'target_audience': 'Students & Self-Taught Developers',
        'features': ['100% free access', 'Interactive exercises', 'Certificates'],
        'is_free_service': True,
        'is_online_shopping': False,
        'is_international': True,
        'is_verified': True,
        'is_featured': True,
        'clicks': 690,
        'ratings': [5, 5, 5, 5, 4],
    },
    {
        'name': 'Nebula DevTools',
        'url': 'https://example.com/nebula-devtools',
        'category_slug': 'technology',
        'short_description': 'Browser-based API inspector, JSON schema validator, and performance profiler.',
        'detailed_description': 'Nebula DevTools helps frontend and backend engineers debug payloads, benchmark latency, and share reproducible API workspaces.',
        'country': 'Germany',
        'target_audience': 'Software Engineers & QA Teams',
        'features': ['Zero-install web app', 'Team workspaces', 'OpenAPI import'],
        'is_free_service': True,
        'is_online_shopping': False,
        'is_international': True,
        'is_verified': True,
        'is_featured': True,
        'clicks': 540,
        'ratings': [5, 4, 5, 5],
    },
    {
        'name': 'PixelForge Arcade',
        'url': 'https://example.com/pixelforge-arcade',
        'category_slug': 'gaming',
        'short_description': 'Curated indie game showcase with playable browser demos and devlogs.',
        'detailed_description': 'PixelForge Arcade spotlights independent game studios, hosting weekly game jams and community playtests.',
        'country': 'Japan',
        'target_audience': 'Indie Gamers & Game Developers',
        'features': ['Browser demos', 'Developer interviews', 'Weekly jams'],
        'is_free_service': True,
        'is_online_shopping': False,
        'is_international': True,
        'is_verified': True,
        'is_featured': False,
        'clicks': 310,
        'ratings': [4, 5, 4],
    },
    {
        'name': 'Wayfarer Atlas',
        'url': 'https://example.com/wayfarer-atlas',
        'category_slug': 'travel',
        'short_description': 'Off-the-beaten-path city guides, train routes, and eco-lodge stays.',
        'detailed_description': 'Wayfarer Atlas compiles slow-travel itineraries written by local photographers and architects.',
        'country': 'Portugal',
        'target_audience': 'Independent Travellers',
        'features': ['Offline maps', 'Rail-first routes', 'Local host picks'],
        'is_free_service': True,
        'is_online_shopping': False,
        'is_international': True,
        'is_verified': True,
        'is_featured': True,
        'clicks': 245,
        'ratings': [5, 4, 5],
    },
    {
        'name': 'Harvest Pantry',
        'url': 'https://example.com/harvest-pantry',
        'category_slug': 'grocery',
        'short_description': 'Farm-direct organic produce, heirloom grains, and zero-waste pantry staples.',
        'detailed_description': 'Harvest Pantry connects regional organic farms directly with urban households for weekly fresh-box deliveries.',
        'country': 'India',
        'target_audience': 'Home Cooks & Families',
        'features': ['Farm-direct', 'Zero-plastic packaging', 'Same-day dispatch'],
        'is_free_service': True,
        'is_online_shopping': True,
        'is_international': False,
        'is_verified': False,
        'is_featured': False,
        'clicks': 130,
        'ratings': [],
    },
    {
        'name': 'Roast & Crumb',
        'url': 'https://example.com/roast-and-crumb',
        'category_slug': 'food-restaurants',
        'short_description': 'Single-origin specialty coffee subscriptions and sourdough baking guides.',
        'detailed_description': 'Roast & Crumb sources micro-lot beans from small-holder farms and roasts to order every Tuesday.',
        'country': 'Australia',
        'target_audience': 'Coffee Lovers & Home Bakers',
        'features': ['Roast-to-order', 'Brew guides', 'Flexible subscriptions'],
        'is_free_service': True,
        'is_online_shopping': True,
        'is_international': True,
        'is_verified': True,
        'is_featured': False,
        'clicks': 210,
        'ratings': [5, 5, 4],
    },
    {
        'name': 'CineVault Indie',
        'url': 'https://example.com/cinevault-indie',
        'category_slug': 'entertainment',
        'short_description': 'Award-winning short films, documentaries, and director Q&As.',
        'detailed_description': 'CineVault Indie streams curated festival selections and spotlights emerging filmmakers around the globe.',
        'country': 'United States',
        'target_audience': 'Film Buffs & Creators',
        'features': ['4K streaming', 'Director commentary', 'Festival archive'],
        'is_free_service': False,
        'is_online_shopping': False,
        'is_international': True,
        'is_verified': True,
        'is_featured': False,
        'clicks': 175,
        'ratings': [3, 4, 4],
    },
]


class Command(BaseCommand):
    help = 'Seeds LinkSpot with categories and clearly-marked demonstration websites.'

    def handle(self, *args, **options):
        cat_map = {}
        for name, slug, icon_name, desc, order in CATEGORIES:
            cat, _ = Category.objects.update_or_create(
                slug=slug,
                defaults={
                    'name': name,
                    'icon_name': icon_name,
                    'description': desc,
                    'display_order': order,
                    'is_active': True,
                },
            )
            cat_map[slug] = cat

        # Create demo reviewer accounts so unique active review constraints are respected
        reviewers = []
        for idx in range(1, 6):
            user, _ = User.objects.get_or_create(
                username=f'demo_reviewer_{idx}',
                defaults={'email': f'reviewer{idx}@demo.linkspot.local', 'is_active': True},
            )
            reviewers.append(user)

        now = timezone.now()
        created_count = 0
        for idx, item in enumerate(DEMO_WEBSITES):
            cat = cat_map[item['category_slug']]
            website, created = Website.objects.get_or_create(
                name=item['name'],
                defaults={
                    'url': item['url'],
                    'category': cat,
                    'short_description': item['short_description'],
                    'detailed_description': item['detailed_description'],
                    'country': item['country'],
                    'target_audience': item['target_audience'],
                    'features': item['features'],
                    'is_free_service': item['is_free_service'],
                    'is_online_shopping': item['is_online_shopping'],
                    'is_international': item['is_international'],
                    'is_verified': item['is_verified'],
                    'is_featured': item['is_featured'],
                    'is_demo': True,
                    'status': Website.Status.APPROVED,
                    'outbound_clicks_count': item['clicks'],
                    'approved_at': now - timedelta(days=idx * 2),
                },
            )
            if created:
                created_count += 1
                for r_idx, rating in enumerate(item['ratings']):
                    Review.objects.create(
                        website=website,
                        user=reviewers[r_idx],
                        rating=rating,
                        title=f'Great experience with {website.name}',
                        body=f'Tested {website.name} and found the {website.category.name.lower()} experience smooth and reliable.',
                    )
                WebsiteClick.objects.create(website=website)

        self.stdout.write(
            self.style.SUCCESS(
                f'Seeded {len(cat_map)} categories and {created_count} new demonstration websites.'
            )
        )
