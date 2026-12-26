from django.urls import path
from . import admin_views, auth_views, detail_views, firebase_auth, owner_views, redirect_views, submission_views, views

urlpatterns = [
    path('health/', views.health_check, name='health-check'),
    path('categories/', views.CategoryListView.as_view(), name='category-list'),
    path('websites/home/', views.homepage_sections, name='homepage-sections'),
    path('websites/check-duplicate/', submission_views.check_duplicate_website, name='website-check-duplicate'),
    path('websites/submit/', submission_views.submit_website_view, name='website-submit'),
    path('websites/', views.WebsiteExploreListView.as_view(), name='website-explore'),
    path('websites/<slug:slug>/reviews/', detail_views.create_review_view, name='website-review-create'),
    path('websites/<slug:slug>/bookmark/', detail_views.toggle_bookmark_view, name='website-bookmark-toggle'),
    path('websites/<slug:slug>/', detail_views.website_detail_view, name='website-detail'),
    path('reviews/<int:review_id>/', detail_views.manage_review_view, name='review-manage'),
    path('reports/', detail_views.create_report_view, name='report-create'),
    path('contact/', detail_views.contact_submit_view, name='contact-submit'),

    # External Redirection
    path('go/<int:website_id>/', redirect_views.redirect_info_view, name='redirect-info'),
    path('go/<int:website_id>/proceed/', redirect_views.redirect_proceed_view, name='redirect-proceed'),
    path('go/<int:website_id>/redirect/', redirect_views.redirect_http_view, name='redirect-http'),

    # Authentication & Profile
    path('auth/csrf/', auth_views.csrf_token_view, name='auth-csrf'),
    path('auth/signup/', auth_views.signup_view, name='auth-signup'),
    path('auth/signin/', auth_views.signin_view, name='auth-signin'),
    path('auth/firebase/', firebase_auth.firebase_signin_view, name='auth-firebase'),
    path('auth/signout/', auth_views.signout_view, name='auth-signout'),
    path('auth/me/', auth_views.me_view, name='auth-me'),
    path('auth/me/activity/', auth_views.me_activity_view, name='auth-me-activity'),
    path('auth/notifications/read/', auth_views.mark_notifications_read_view, name='auth-notifications-read'),
    path('auth/forgot-password/', auth_views.forgot_password_view, name='auth-forgot-password'),
    path('auth/reset-password/', auth_views.reset_password_view, name='auth-reset-password'),
    path('auth/verify-email/', auth_views.verify_email_view, name='auth-verify-email'),
    path('auth/resend-verification/', auth_views.resend_verification_view, name='auth-resend-verification'),

    # Admin Dashboard (IsAdminUser protected)
    path('admin/overview/', admin_views.admin_overview_view, name='admin-overview'),
    path('admin/websites/', admin_views.admin_websites_list_view, name='admin-websites'),
    path('admin/websites/<int:website_id>/', admin_views.admin_website_update_view, name='admin-website-update'),
    path('admin/users/', admin_views.admin_users_list_view, name='admin-users'),
    path('admin/users/<int:user_id>/', admin_views.admin_user_update_view, name='admin-user-update'),
    path('admin/user-audit-logs/', admin_views.admin_user_audit_logs_view, name='admin-user-audit-logs'),
    path('admin/reviews/', admin_views.admin_reviews_list_view, name='admin-reviews'),
    path('admin/reviews/<int:review_id>/', admin_views.admin_review_delete_view, name='admin-review-delete'),
    path('admin/reports/', admin_views.admin_reports_list_view, name='admin-reports'),
    path('admin/reports/<int:report_id>/', admin_views.admin_report_update_view, name='admin-report-update'),
    path('admin/categories/', admin_views.admin_categories_view, name='admin-categories'),
    path('admin/security/', admin_views.admin_security_events_view, name='admin-security-events'),
    path('admin/security/<int:event_pk>/', admin_views.admin_security_event_update_view, name='admin-security-event-update'),

    # Multi-Owner Hierarchy Management (Primary Owner Only except invitation acceptance)
    path('admin/owners/', owner_views.owner_management_list_view, name='admin-owners-list'),
    path('admin/owners/add/', owner_views.owner_add_or_invite_view, name='admin-owners-add'),
    path('admin/owners/accept-invitation/', owner_views.owner_accept_invitation_view, name='admin-owners-accept-invite'),
    path('admin/owners/invitations/<int:invite_id>/revoke/', owner_views.owner_revoke_invitation_view, name='admin-owners-revoke-invite'),
    path('admin/owners/audit-logs/', owner_views.owner_audit_logs_view, name='admin-owners-audit-logs'),
    path('admin/owners/<int:user_id>/', owner_views.owner_update_view, name='admin-owners-update'),
    path('admin/owners/<int:user_id>/remove/', owner_views.owner_remove_view, name='admin-owners-remove'),
]
