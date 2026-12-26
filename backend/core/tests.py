from django.contrib.auth import get_user_model
from django.test import TestCase
from rest_framework.test import APIClient

from .models import Category, Review, UserProfile, Website

User = get_user_model()


class DiscoveryApiTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.user = User.objects.create_user(username='alice', password='StrongPassword123!')
        self.cat_fashion = Category.objects.create(
            name='Fashion & Clothing', slug='fashion-clothing', display_order=1
        )
        self.cat_tech = Category.objects.create(
            name='Technology', slug='technology', display_order=2
        )

        self.approved_site = Website.objects.create(
            name='Fashion World',
            url='https://example.com/fashion-world',
            category=self.cat_fashion,
            short_description='Trendy online outfits.',
            detailed_description='Full clothing catalog.',
            country='India',
            status=Website.Status.APPROVED,
            is_verified=True,
            is_featured=True,
            outbound_clicks_count=50,
        )
        self.pending_site = Website.objects.create(
            name='Secret Pending Store',
            url='https://example.com/pending',
            category=self.cat_tech,
            short_description='Pending approval.',
            detailed_description='Should not appear publicly.',
            country='India',
            status=Website.Status.PENDING,
        )
        Review.objects.create(
            website=self.approved_site,
            user=self.user,
            rating=5,
            title='Awesome',
            body='Great selection.',
        )

    def test_categories_only_count_approved_websites(self):
        res = self.client.get('/api/categories/')
        self.assertEqual(res.status_code, 200)
        counts = {item['slug']: item['website_count'] for item in res.data}
        self.assertEqual(counts['fashion-clothing'], 1)
        self.assertEqual(counts['technology'], 0)

    def test_homepage_excludes_pending_websites(self):
        res = self.client.get('/api/websites/home/')
        self.assertEqual(res.status_code, 200)
        names = [w['name'] for w in res.data['recently_added']]
        self.assertIn('Fashion World', names)
        self.assertNotIn('Secret Pending Store', names)
        self.assertEqual(res.data['recently_added'][0]['average_rating'], 5.0)
        self.assertEqual(res.data['recently_added'][0]['review_count'], 1)

    def test_explore_filtering_and_sorting(self):
        res = self.client.get('/api/websites/?q=Fashion&verified=true&sort=most_visited')
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data['count'], 1)
        self.assertEqual(res.data['results'][0]['name'], 'Fashion World')

        res_empty = self.client.get('/api/websites/?rating=not_rated')
        self.assertEqual(res_empty.status_code, 200)
        self.assertEqual(res_empty.data['count'], 0)


class AuthAndProfileApiTests(TestCase):
    def setUp(self):
        self.client = APIClient()

    def test_signup_duplicate_checks_and_signin(self):
        res = self.client.post(
            '/api/auth/signup/',
            {
                'full_name': 'Priya Nair',
                'username': 'priya_nair',
                'email': 'priya@example.com',
                'password': 'SecurePassword#2026',
                'confirm_password': 'SecurePassword#2026',
                'accept_terms': True,
            },
            format='json',
        )
        self.assertEqual(res.status_code, 201)
        self.assertEqual(res.data['user']['username'], 'priya_nair')
        self.assertFalse(res.data['email_configured'])

        # Duplicate email/username rejected
        dup = self.client.post(
            '/api/auth/signup/',
            {
                'full_name': 'Another',
                'username': 'PRIYA_NAIR',
                'email': 'PRIYA@example.com',
                'password': 'SecurePassword#2026',
                'confirm_password': 'SecurePassword#2026',
                'accept_terms': True,
            },
            format='json',
        )
        self.assertEqual(dup.status_code, 400)
        self.assertIn('username', dup.data['errors'])
        self.assertIn('email', dup.data['errors'])

        # Signout and Signin with email
        self.client.post('/api/auth/signout/')
        bad = self.client.post(
            '/api/auth/signin/',
            {'identifier': 'unknown@example.com', 'password': 'wrong'},
            format='json',
        )
        self.assertEqual(bad.status_code, 401)

        ok = self.client.post(
            '/api/auth/signin/',
            {'identifier': 'priya@example.com', 'password': 'SecurePassword#2026', 'remember_me': True},
            format='json',
        )
        self.assertEqual(ok.status_code, 200)
        self.assertEqual(ok.data['user']['profile']['full_name'], 'Priya Nair')

    def test_email_verification_and_profile_update(self):
        user = User.objects.create_user(username='bob', email='bob@example.com', password='BobPassword123!')
        profile = UserProfile.objects.create(
            user=user, full_name='Bob Builder', email_verification_token='tok123'
        )
        res = self.client.post('/api/auth/verify-email/', {'token': 'tok123'}, format='json')
        self.assertEqual(res.status_code, 200)
        profile.refresh_from_db()
        self.assertTrue(profile.email_verified)

        self.client.force_authenticate(user=user)
        upd = self.client.patch('/api/auth/me/', {'full_name': 'Bobby Builder', 'bio': 'Explorer'}, format='json')
        self.assertEqual(upd.status_code, 200)
        self.assertEqual(upd.data['user']['profile']['full_name'], 'Bobby Builder')


class WebsiteSubmissionTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.user = User.objects.create_user(username='submitter', password='StrongPassword123!')
        self.cat = Category.objects.create(name='Education', slug='education')

    def test_submission_requires_auth_and_defaults_to_pending(self):
        unauth = self.client.post('/api/websites/submit/', {}, format='json')
        self.assertEqual(unauth.status_code, 403)

        self.client.force_authenticate(user=self.user)
        res = self.client.post(
            '/api/websites/submit/',
            {
                'name': 'LearnCraft',
                'url': 'https://learncraft.example.com',
                'category_id': self.cat.id,
                'short_description': 'Interactive coding lessons.',
                'detailed_description': 'A complete platform for learning software engineering interactively.',
                'country': 'India',
                'features': '["Free lessons", "Interactive editor"]',
            },
            format='json',
        )
        self.assertEqual(res.status_code, 201)
        self.assertEqual(res.data['status'], Website.Status.PENDING)

        # Duplicate domain rejected
        dup = self.client.post(
            '/api/websites/submit/',
            {
                'name': 'LearnCraft Mirror',
                'url': 'https://www.learncraft.example.com/home',
                'category_id': self.cat.id,
                'short_description': 'Duplicate domain.',
                'detailed_description': 'Testing duplicate domain rejection on submission.',
                'country': 'India',
            },
            format='json',
        )
        self.assertEqual(dup.status_code, 400)
        self.assertIn('url', dup.data['errors'])

    def test_rejects_unsafe_url_schemes_and_localhost(self):
        self.client.force_authenticate(user=self.user)
        bad_scheme = self.client.post(
            '/api/websites/submit/',
            {
                'name': 'Bad Site',
                'url': 'javascript:alert(1)',
                'category_id': self.cat.id,
                'short_description': 'Bad URL.',
                'detailed_description': 'Should fail validation immediately.',
                'country': 'India',
            },
            format='json',
        )
        self.assertEqual(bad_scheme.status_code, 400)
        self.assertIn('url', bad_scheme.data['errors'])

        bad_local = self.client.post(
            '/api/websites/submit/',
            {
                'name': 'Local Site',
                'url': 'http://127.0.0.1:8000',
                'category_id': self.cat.id,
                'short_description': 'Localhost URL.',
                'detailed_description': 'Should fail private/loopback IP validation.',
                'country': 'India',
            },
            format='json',
        )
        self.assertEqual(bad_local.status_code, 400)
        self.assertIn('url', bad_local.data['errors'])


class DetailReviewBookmarkReportTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.alice = User.objects.create_user(username='alice2', password='StrongPassword123!')
        self.bob = User.objects.create_user(username='bob2', password='StrongPassword123!')
        self.cat = Category.objects.create(name='Gaming', slug='gaming')
        self.site = Website.objects.create(
            name='PixelForge',
            url='https://pixelforge.example.com',
            category=self.cat,
            short_description='Indie games.',
            detailed_description='Playable browser demos and developer devlogs.',
            country='Japan',
            status=Website.Status.APPROVED,
        )

    def test_review_lifecycle_and_permissions(self):
        self.client.force_authenticate(user=self.alice)
        r1 = self.client.post(
            f'/api/websites/{self.site.slug}/reviews/',
            {'rating': 5, 'title': 'Fun demos', 'body': 'Loved playing the indie demos here!'},
            format='json',
        )
        self.assertEqual(r1.status_code, 201)
        rev_id = r1.data['id']

        # Duplicate review rejected
        dup = self.client.post(
            f'/api/websites/{self.site.slug}/reviews/',
            {'rating': 4, 'title': 'Again', 'body': 'Trying a second active review.'},
            format='json',
        )
        self.assertEqual(dup.status_code, 400)

        # Bob cannot edit Alice's review
        self.client.force_authenticate(user=self.bob)
        forbidden = self.client.patch(
            f'/api/reviews/{rev_id}/',
            {'rating': 1, 'title': 'Hacked', 'body': 'Should fail.'},
            format='json',
        )
        self.assertEqual(forbidden.status_code, 403)

        # Alice can edit and delete
        self.client.force_authenticate(user=self.alice)
        edited = self.client.patch(
            f'/api/reviews/{rev_id}/',
            {'rating': 4, 'title': 'Updated', 'body': 'Still very fun overall.'},
            format='json',
        )
        self.assertEqual(edited.status_code, 200)
        self.assertEqual(edited.data['rating'], 4)

        deleted = self.client.delete(f'/api/reviews/{rev_id}/')
        self.assertEqual(deleted.status_code, 200)

    def test_bookmark_report_and_contact(self):
        self.client.force_authenticate(user=self.alice)
        bm1 = self.client.post(f'/api/websites/{self.site.slug}/bookmark/')
        self.assertEqual(bm1.status_code, 200)
        self.assertTrue(bm1.data['bookmarked'])

        bm2 = self.client.post(f'/api/websites/{self.site.slug}/bookmark/')
        self.assertFalse(bm2.data['bookmarked'])

        rep = self.client.post(
            '/api/reports/',
            {'website_id': self.site.id, 'reason': 'broken_link', 'details': '404 on home'},
            format='json',
        )
        self.assertEqual(rep.status_code, 201)

        contact = self.client.post(
            '/api/contact/',
            {
                'name': 'Alice',
                'email': 'alice@example.com',
                'subject': 'Hello',
                'message': 'Testing the contact endpoint on LinkSpot.',
            },
            format='json',
        )
        self.assertEqual(contact.status_code, 201)


class ExternalRedirectTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.cat = Category.objects.create(name='Tech', slug='tech-redir')
        self.approved = Website.objects.create(
            name='Safe Site',
            url='https://example.org/safe',
            category=self.cat,
            short_description='Safe external site.',
            detailed_description='Testing external redirect security.',
            country='Global',
            status=Website.Status.APPROVED,
        )
        self.pending = Website.objects.create(
            name='Pending Site',
            url='https://example.org/pending',
            category=self.cat,
            short_description='Pending.',
            detailed_description='Should not be exposed on /go/.',
            country='Global',
            status=Website.Status.PENDING,
        )

    def test_redirect_confirmation_and_click_tracking(self):
        info = self.client.get(f'/api/go/{self.approved.id}/')
        self.assertEqual(info.status_code, 200)
        self.assertEqual(info.data['domain'], 'example.org')

        # Unapproved website must not be exposed
        hidden = self.client.get(f'/api/go/{self.pending.id}/')
        self.assertEqual(hidden.status_code, 404)

        # Query param cannot override destination (no open redirect)
        proceed = self.client.post(f'/api/go/{self.approved.id}/proceed/?next=https://evil.com')
        self.assertEqual(proceed.status_code, 200)
        self.assertEqual(proceed.data['redirect_url'], 'https://example.org/safe')

        self.approved.refresh_from_db()
        self.assertEqual(self.approved.outbound_clicks_count, 1)

        http_redir = self.client.get(f'/api/go/{self.approved.id}/redirect/')
        self.assertEqual(http_redir.status_code, 302)
        self.assertEqual(http_redir['Location'], 'https://example.org/safe')


class AdminDashboardAuthorizationTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.regular = User.objects.create_user(username='regular', password='StrongPassword123!')
        self.admin = User.objects.create_user(
            username='admin_user', password='StrongPassword123!', is_staff=True
        )
        self.cat = Category.objects.create(name='Tools', slug='tools-admin')
        self.pending_site = Website.objects.create(
            name='Pending Tool',
            url='https://tool.example.com',
            category=self.cat,
            short_description='Tool waiting approval.',
            detailed_description='Detailed description for pending tool.',
            country='Global',
            status=Website.Status.PENDING,
        )

    def test_non_admin_is_blocked_from_admin_endpoints(self):
        self.client.force_authenticate(user=self.regular)
        res = self.client.get('/api/admin/overview/')
        self.assertEqual(res.status_code, 403)

        patch_res = self.client.patch(
            f'/api/admin/websites/{self.pending_site.id}/',
            {'status': 'approved'},
            format='json',
        )
        self.assertEqual(patch_res.status_code, 403)

        # Even if a user tries to escalate their role via /api/auth/me/
        esc = self.client.patch(
            '/api/auth/me/',
            {'role': 'owner', 'is_staff': True},
            format='json',
        )
        self.assertEqual(esc.status_code, 403)

    def test_admin_can_approve_verify_and_log_actions(self):
        owner = User.objects.create_user(
            username='nithish_owner',
            email='s.nithishkumarnk15@gmail.com',
            password='StrongPassword123!',
            is_staff=True,
        )
        UserProfile.objects.create(
            user=owner,
            full_name='Nithish Kumar S',
            role=UserProfile.Role.PRIMARY_OWNER,
            email_verified=True,
        )
        self.client.force_authenticate(user=owner)
        ov = self.client.get('/api/admin/overview/')
        self.assertEqual(ov.status_code, 200)
        self.assertEqual(ov.data['stats']['pending_websites'], 1)

        upd = self.client.patch(
            f'/api/admin/websites/{self.pending_site.id}/',
            {'status': 'approved', 'is_verified': True, 'admin_feedback': 'Looks great!'},
            format='json',
        )
        self.assertEqual(upd.status_code, 200)
        self.pending_site.refresh_from_db()
        self.assertEqual(self.pending_site.status, Website.Status.APPROVED)
        self.assertTrue(self.pending_site.is_verified)
        self.assertEqual(self.pending_site.admin_feedback, 'Looks great!')

        ov2 = self.client.get('/api/admin/overview/')
        self.assertEqual(ov2.data['stats']['approved_websites'], 1)
        self.assertGreaterEqual(len(ov2.data['recent_logs']), 1)

        # Even an arbitrary staff user whose email is NOT s.nithishkumarnk15@gmail.com is blocked
        self.client.force_authenticate(user=self.admin)
        blocked_staff = self.client.get('/api/admin/overview/')
        self.assertEqual(blocked_staff.status_code, 403)

    def test_sitemap_includes_only_approved_websites(self):
        res = self.client.get('/sitemap.xml')
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res['Content-Type'], 'application/xml')
        self.assertNotIn(self.pending_site.slug, res.content.decode())


class CuratedStoresAndFilterTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.cat_fashion = Category.objects.create(name='Fashion & Clothing', slug='fashion-clothing')
        self.cat_shoes = Category.objects.create(name='Shoes & Footwear', slug='shoes-footwear')

    def test_url_cleaning_and_combined_explore_filters(self):
        from core.management.commands.seed_curated_stores import clean_canonical_url

        dirty = 'https://www.bewakoof.com/buy-2-mens-oversized-t-shirts-at-1199?gender=men&fbclid=IwAR123&utm_source=fb'
        cleaned = clean_canonical_url(dirty)
        self.assertEqual(
            cleaned,
            'https://www.bewakoof.com/buy-2-mens-oversized-t-shirts-at-1199?gender=men',
        )

        Website.objects.create(
            name='Bewakoof',
            url=cleaned,
            category=self.cat_fashion,
            subcategory="Men's Clothing",
            short_description="Online fashion store offering men's clothing, oversized T-shirts.",
            detailed_description="Bewakoof men's clothing and oversized T-shirts.",
            country='India',
            status=Website.Status.APPROVED,
        )

        res = self.client.get(
            '/api/websites/?q=T-shirt&category=fashion-clothing&country=India&sort=recently_added'
        )
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data['count'], 1)
        self.assertEqual(res.data['results'][0]['name'], 'Bewakoof')
        self.assertEqual(res.data['results'][0]['subcategory'], "Men's Clothing")


class FirebaseAuthTests(TestCase):
    def setUp(self):
        self.client = APIClient()

    def test_missing_or_invalid_firebase_token_rejected(self):
        missing = self.client.post('/api/auth/firebase/', {}, format='json')
        self.assertEqual(missing.status_code, 400)

        invalid = self.client.post(
            '/api/auth/firebase/', {'id_token': 'not-a-valid-jwt'}, format='json'
        )
        self.assertEqual(invalid.status_code, 401)

    def test_firebase_user_creation_and_no_duplicates_on_repeat_login(self):
        from unittest.mock import patch

        claims = {
            'sub': 'firebase-uid-12345',
            'email': 'googleuser@example.com',
            'name': 'Nithish Kumar',
            'email_verified': True,
        }
        with patch('core.firebase_auth.verify_firebase_id_token', return_value=claims):
            # 1. Unregistered user trying to Sign In must be denied without auto-creating account
            unreg_signin = self.client.post(
                '/api/auth/firebase/', {'id_token': 'fake-valid', 'mode': 'signin'}, format='json'
            )
            self.assertEqual(unreg_signin.status_code, 404)
            self.assertEqual(unreg_signin.data['code'], 'account_not_found')
            self.assertEqual(
                UserProfile.objects.filter(firebase_uid='firebase-uid-12345').count(), 0
            )

            # 2. New user Sign Up succeeds
            r1 = self.client.post(
                '/api/auth/firebase/', {'id_token': 'fake-valid', 'mode': 'signup'}, format='json'
            )
            self.assertEqual(r1.status_code, 201)
            uid1 = r1.data['user']['id']
            self.assertTrue(r1.data['user']['profile']['email_verified'])
            self.assertEqual(r1.data['user']['role'], 'user')
            self.assertFalse(r1.data['user']['is_owner'])

            # 3. Existing user trying to Sign Up again is rejected (409)
            dup_signup = self.client.post(
                '/api/auth/firebase/', {'id_token': 'fake-valid', 'mode': 'signup'}, format='json'
            )
            self.assertEqual(dup_signup.status_code, 409)
            self.assertEqual(dup_signup.data['code'], 'account_exists')

            # 4. Existing user Sign In succeeds and reuses same user
            r2 = self.client.post(
                '/api/auth/firebase/', {'id_token': 'fake-valid', 'mode': 'signin'}, format='json'
            )
            self.assertEqual(r2.status_code, 200)
            self.assertEqual(r2.data['user']['id'], uid1)
            self.assertEqual(
                UserProfile.objects.filter(firebase_uid='firebase-uid-12345').count(), 1
            )

            # 5. Disabled account Sign In is denied (403)
            u = User.objects.get(pk=uid1)
            u.is_active = False
            u.save()
            disabled = self.client.post(
                '/api/auth/firebase/', {'id_token': 'fake-valid', 'mode': 'signin'}, format='json'
            )
            self.assertEqual(disabled.status_code, 403)

    def test_exclusive_owner_firebase_login(self):
        from unittest.mock import patch

        owner_claims = {
            'sub': 'owner-firebase-uid',
            'email': 's.nithishkumarnk15@gmail.com',
            'name': 'Nithish Kumar S',
            'email_verified': True,
        }
        with patch('core.firebase_auth.verify_firebase_id_token', return_value=owner_claims):
            res = self.client.post(
                '/api/auth/firebase/', {'id_token': 'owner-tok', 'mode': 'signup'}, format='json'
            )
            self.assertEqual(res.status_code, 201)
            self.assertEqual(res.data['user']['role'], 'secondary_owner')
            self.assertTrue(res.data['user']['is_owner'])
            self.assertTrue(res.data['user']['is_secondary_owner'])

            ov = self.client.get('/api/admin/overview/')
            self.assertEqual(ov.status_code, 200)

        # Previous owner email must no longer receive owner permissions
        old_owner_claims = {
            'sub': 'old-owner-firebase-uid',
            'email': 'nithishkumarnk15@gmail.com',
            'name': 'Old Email',
            'email_verified': True,
        }
        with patch('core.firebase_auth.verify_firebase_id_token', return_value=old_owner_claims):
            res_old = self.client.post(
                '/api/auth/firebase/', {'id_token': 'old-tok', 'mode': 'signup'}, format='json'
            )
            self.assertEqual(res_old.status_code, 201)
            self.assertEqual(res_old.data['user']['role'], 'user')
            self.assertFalse(res_old.data['user']['is_owner'])

            ov_old = self.client.get('/api/admin/overview/')
            self.assertEqual(ov_old.status_code, 403)


class SecurityMonitoringAndAlertTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.owner = User.objects.create_user(
            username='owner_sec',
            email='s.nithishkumarnk15@gmail.com',
            password='StrongPassword123!',
            is_staff=True,
        )
        UserProfile.objects.create(
            user=self.owner,
            full_name='Nithish Kumar S',
            role=UserProfile.Role.PRIMARY_OWNER,
            email_verified=True,
        )
        self.normal = User.objects.create_user(
            username='normal_sec',
            email='normal@example.com',
            password='StrongPassword123!',
        )
        UserProfile.objects.create(user=self.normal, full_name='Normal User', email_verified=True)

    def test_security_headers_and_owner_only_security_logs(self):
        res = self.client.get('/api/health/')
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res['X-Content-Type-Options'], 'nosniff')
        self.assertIn("frame-ancestors 'none'", res['Content-Security-Policy'])

        self.client.force_authenticate(user=self.normal)
        denied = self.client.get('/api/admin/security/')
        self.assertEqual(denied.status_code, 403)

        self.client.force_authenticate(user=self.owner)
        allowed = self.client.get('/api/admin/security/')
        self.assertEqual(allowed.status_code, 200)
        self.assertGreaterEqual(allowed.data['counts']['high'], 1)

        event_pk = allowed.data['results'][0]['id']
        upd = self.client.patch(
            f'/api/admin/security/{event_pk}/',
            {'status': 'reviewed', 'owner_notes': 'Investigated and blocked.'},
            format='json',
        )
        self.assertEqual(upd.status_code, 200)
        self.assertEqual(upd.data['status'], 'reviewed')

    def test_high_severity_email_alert_and_deduplication(self):
        from django.core import mail
        from django.test import override_settings

        with override_settings(
            EMAIL_CONFIGURED=True,
            EMAIL_BACKEND='django.core.mail.backends.locmem.EmailBackend',
            SECURITY_ALERT_EMAIL='s.nithishkumarnk15@gmail.com',
        ):
            self.client.force_authenticate(user=self.normal)
            # 1st privilege escalation attempt -> sends email
            r1 = self.client.patch('/api/auth/me/', {'role': 'owner'}, format='json')
            self.assertEqual(r1.status_code, 403)
            self.assertEqual(len(mail.outbox), 1)
            self.assertEqual(
                mail.outbox[0].subject,
                '[LinkSPOT Security Alert] Suspicious Activity Detected',
            )
            self.assertEqual(mail.outbox[0].to, ['s.nithishkumarnk15@gmail.com'])
            self.assertNotIn('StrongPassword123!', mail.outbox[0].body)

            # 2nd identical attempt within cooldown -> deduplicated (no email flood)
            r2 = self.client.patch('/api/auth/me/', {'role': 'owner'}, format='json')
            self.assertEqual(r2.status_code, 403)
            self.assertEqual(len(mail.outbox), 1)


class FashionAudienceAndOwnerUserEditTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.owner = User.objects.create_user(
            username='owner_u',
            email='s.nithishkumarnk15@gmail.com',
            password='StrongPassword123!',
            is_staff=True,
        )
        UserProfile.objects.create(
            user=self.owner,
            full_name='Nithish Kumar S',
            role=UserProfile.Role.PRIMARY_OWNER,
            email_verified=True,
        )
        self.user = User.objects.create_user(
            username='normal_u',
            email='normal_u@example.com',
            password='StrongPassword123!',
        )
        UserProfile.objects.create(
            user=self.user, full_name='Normal User', bio='Original bio', email_verified=True
        )
        self.cat_fashion = Category.objects.create(name='Fashion & Clothing', slug='fashion-clothing')

    def test_men_women_children_filters_are_isolated(self):
        Website.objects.create(
            name='MenStore',
            url='https://men.example.com',
            category=self.cat_fashion,
            subcategory="Men's Clothing",
            short_description='Men wear.',
            detailed_description='Clothing for men.',
            country='India',
            status=Website.Status.APPROVED,
        )
        Website.objects.create(
            name='WomenStore',
            url='https://women.example.com',
            category=self.cat_fashion,
            subcategory="Women's Clothing",
            short_description='Women wear.',
            detailed_description='Clothing for women.',
            country='India',
            status=Website.Status.APPROVED,
        )
        Website.objects.create(
            name='KidsStore',
            url='https://kids.example.com',
            category=self.cat_fashion,
            subcategory="Children's Clothing",
            short_description='Kids wear.',
            detailed_description='Clothing for children.',
            country='India',
            status=Website.Status.APPROVED,
        )

        men = self.client.get('/api/websites/?category=fashion-clothing&audience=men')
        self.assertEqual([w['name'] for w in men.data['results']], ['MenStore'])

        women = self.client.get('/api/websites/?category=fashion-clothing&audience=women')
        self.assertEqual([w['name'] for w in women.data['results']], ['WomenStore'])

        children = self.client.get('/api/websites/?category=fashion-clothing&audience=children')
        self.assertEqual([w['name'] for w in children.data['results']], ['KidsStore'])

    def test_owner_can_edit_user_profile_with_audit_and_notification(self):
        # Normal user cannot access owner user management
        self.client.force_authenticate(user=self.user)
        denied = self.client.get(f'/api/admin/users/{self.user.id}/')
        self.assertEqual(denied.status_code, 403)

        # Exclusive owner can inspect and edit permitted fields
        self.client.force_authenticate(user=self.owner)
        detail = self.client.get(f'/api/admin/users/{self.user.id}/')
        self.assertEqual(detail.status_code, 200)
        self.assertNotIn('password', detail.data['user'])

        upd = self.client.patch(
            f'/api/admin/users/{self.user.id}/',
            {'full_name': 'Updated Name', 'bio': 'Updated bio by owner'},
            format='json',
        )
        self.assertEqual(upd.status_code, 200)
        self.assertEqual(upd.data['changes_recorded'], 2)

        # Password/role edits blocked
        bad = self.client.patch(
            f'/api/admin/users/{self.user.id}/',
            {'role': 'owner'},
            format='json',
        )
        self.assertEqual(bad.status_code, 400)

        # Audit logs recorded
        logs = self.client.get('/api/admin/user-audit-logs/')
        self.assertEqual(logs.status_code, 200)
        self.assertEqual(len(logs.data['results']), 2)

        # Affected user receives in-app notification
        self.client.force_authenticate(user=self.user)
        act = self.client.get('/api/auth/me/activity/')
        self.assertEqual(act.status_code, 200)
        self.assertEqual(len(act.data['notifications']), 1)
        self.assertIn('LinkSPOT administration', act.data['notifications'][0]['message'])


class MultiOwnerHierarchyTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.primary = User.objects.create_user(
            username='primary_owner',
            email='amogaraj8@gmail.com',
            password='StrongPassword123!',
            is_staff=True,
        )
        UserProfile.objects.create(
            user=self.primary,
            full_name='Amogaraj S',
            role=UserProfile.Role.PRIMARY_OWNER,
            email_verified=True,
            auth_provider='google',
        )
        self.secondary = User.objects.create_user(
            username='secondary_owner',
            email='s.nithishkumarnk15@gmail.com',
            password='StrongPassword123!',
            is_staff=True,
        )
        UserProfile.objects.create(
            user=self.secondary,
            full_name='Nithish Kumar S',
            role=UserProfile.Role.SECONDARY_OWNER,
            email_verified=True,
            auth_provider='google',
        )
        self.normal = User.objects.create_user(
            username='normal_member',
            email='member@example.com',
            password='StrongPassword123!',
        )
        UserProfile.objects.create(
            user=self.normal,
            full_name='Normal Member',
            role=UserProfile.Role.USER,
            email_verified=True,
            auth_provider='google',
        )

    def test_primary_and_secondary_hierarchy_and_restrictions(self):
        # 1. Primary owner has full access including owner management
        self.client.force_authenticate(user=self.primary)
        self.assertEqual(self.client.get('/api/admin/owners/').status_code, 200)
        self.assertEqual(self.client.get('/api/admin/overview/').status_code, 200)

        # 2. Secondary owner can access normal admin endpoints
        self.client.force_authenticate(user=self.secondary)
        self.assertEqual(self.client.get('/api/admin/overview/').status_code, 200)
        self.assertEqual(self.client.get('/api/admin/websites/').status_code, 200)
        self.assertEqual(self.client.get('/api/admin/users/').status_code, 200)

        # 3-5. Secondary owner CANNOT view/add/remove owners or modify Primary Owner
        self.assertEqual(self.client.get('/api/admin/owners/').status_code, 403)
        self.assertEqual(
            self.client.post(
                '/api/admin/owners/add/',
                {'email': 'member@example.com', 'target_level': 'SECONDARY_OWNER'},
                format='json',
            ).status_code,
            403,
        )
        self.assertEqual(
            self.client.post(
                f'/api/admin/owners/{self.primary.id}/remove/',
                {'confirm_reauth': True},
                format='json',
            ).status_code,
            403,
        )
        self.assertEqual(
            self.client.patch(
                f'/api/admin/users/{self.primary.id}/',
                {'full_name': 'Hacked'},
                format='json',
            ).status_code,
            403,
        )

        # 6-7. Normal user cannot access owner APIs or escalate role
        self.client.force_authenticate(user=self.normal)
        self.assertEqual(self.client.get('/api/admin/overview/').status_code, 403)
        self.assertEqual(self.client.get('/api/admin/owners/').status_code, 403)
        self.assertEqual(
            self.client.patch(
                '/api/auth/me/',
                {'role': 'primary_owner'},
                format='json',
            ).status_code,
            403,
        )

    def test_add_permissions_remove_and_audit_logs(self):
        self.client.force_authenticate(user=self.primary)

        # 8. Primary owner promotes normal user to Secondary Owner
        add_res = self.client.post(
            '/api/admin/owners/add/',
            {'email': 'member@example.com', 'target_level': 'SECONDARY_OWNER'},
            format='json',
        )
        self.assertEqual(add_res.status_code, 201)
        self.normal.refresh_from_db()
        self.assertEqual(self.normal.profile.role, UserProfile.Role.SECONDARY_OWNER)

        # 9. Primary owner revokes manage_categories permission from new Secondary Owner
        perm_res = self.client.patch(
            f'/api/admin/owners/{self.normal.id}/',
            {
                'action': 'update_permissions',
                'permissions': {'manage_categories': False},
            },
            format='json',
        )
        self.assertEqual(perm_res.status_code, 200)

        self.client.force_authenticate(user=self.normal)
        self.assertEqual(self.client.get('/api/admin/categories/').status_code, 403)
        self.assertEqual(self.client.get('/api/admin/websites/').status_code, 200)

        # 10. Primary owner removes Secondary Owner (requires reauth); normal account remains intact
        self.client.force_authenticate(user=self.primary)
        denied_no_reauth = self.client.post(
            f'/api/admin/owners/{self.normal.id}/remove/',
            {},
            format='json',
        )
        self.assertEqual(denied_no_reauth.status_code, 403)

        rem_res = self.client.post(
            f'/api/admin/owners/{self.normal.id}/remove/',
            {'confirm_reauth': True},
            format='json',
        )
        self.assertEqual(rem_res.status_code, 200)
        self.normal.refresh_from_db()
        self.assertTrue(self.normal.is_active)
        self.assertEqual(self.normal.profile.role, UserProfile.Role.USER)

        # 11. Audit logs recorded all owner actions
        logs = self.client.get('/api/admin/owners/audit-logs/')
        self.assertEqual(logs.status_code, 200)
        actions = [l['action'] for l in logs.data['results']]
        self.assertIn('owner_added', actions)
        self.assertIn('permissions_updated', actions)
        self.assertIn('owner_removed', actions)

    def test_owner_invitation_requires_verified_matching_google_account(self):
        self.client.force_authenticate(user=self.primary)
        inv = self.client.post(
            '/api/admin/owners/add/',
            {'email': 'invited@example.com', 'target_level': 'SECONDARY_OWNER'},
            format='json',
        )
        self.assertEqual(inv.status_code, 201)
        token = inv.data['invite_url'].split('token=')[1]

        # Normal user with wrong email cannot accept
        self.client.force_authenticate(user=self.normal)
        wrong = self.client.post(
            '/api/admin/owners/accept-invitation/',
            {'token': token},
            format='json',
        )
        self.assertEqual(wrong.status_code, 403)

        # Matching verified Google user accepts and becomes Secondary Owner
        invited_user = User.objects.create_user(
            username='invited_google',
            email='invited@example.com',
            password=None,
        )
        UserProfile.objects.create(
            user=invited_user,
            full_name='Invited Google',
            email_verified=True,
            auth_provider='google',
        )
        self.client.force_authenticate(user=invited_user)
        ok = self.client.post(
            '/api/admin/owners/accept-invitation/',
            {'token': token},
            format='json',
        )
        self.assertEqual(ok.status_code, 200)
        invited_user.refresh_from_db()
        self.assertEqual(invited_user.profile.role, UserProfile.Role.SECONDARY_OWNER)
