from urllib.parse import urlparse
from django.conf import settings
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models
from django.utils.text import slugify


class Category(models.Model):
    name = models.CharField(max_length=100, unique=True)
    slug = models.SlugField(max_length=120, unique=True, db_index=True)
    description = models.TextField(blank=True)
    icon_name = models.CharField(max_length=50, default='Globe')
    display_order = models.PositiveIntegerField(default=0)
    is_active = models.BooleanField(default=True, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['display_order', 'name']
        verbose_name_plural = 'Categories'

    def save(self, *args, **kwargs):
        if not self.slug:
            self.slug = slugify(self.name)
        super().save(*args, **kwargs)

    def __str__(self):
        return self.name


class Website(models.Model):
    class Status(models.TextChoices):
        PENDING = 'pending', 'Pending'
        APPROVED = 'approved', 'Approved'
        REJECTED = 'rejected', 'Rejected'
        SUSPENDED = 'suspended', 'Suspended'

    name = models.CharField(max_length=150, db_index=True)
    slug = models.SlugField(max_length=170, unique=True, db_index=True)
    url = models.URLField(max_length=500)
    original_url = models.URLField(max_length=1000, blank=True)
    domain = models.CharField(max_length=255, db_index=True)
    category = models.ForeignKey(
        Category, on_delete=models.PROTECT, related_name='websites'
    )
    subcategory = models.CharField(max_length=120, blank=True, db_index=True)
    short_description = models.CharField(max_length=260)
    detailed_description = models.TextField()
    logo = models.ImageField(upload_to='websites/logos/', blank=True, null=True)
    thumbnail = models.ImageField(upload_to='websites/thumbnails/', blank=True, null=True)
    logo_url = models.URLField(max_length=500, blank=True)
    thumbnail_url = models.URLField(max_length=500, blank=True)
    country = models.CharField(max_length=100, db_index=True)
    target_audience = models.CharField(max_length=200, blank=True)
    features = models.JSONField(default=list, blank=True)
    additional_info = models.TextField(blank=True)

    is_free_service = models.BooleanField(default=True, db_index=True)
    is_online_shopping = models.BooleanField(default=False, db_index=True)
    is_international = models.BooleanField(default=True, db_index=True)

    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.PENDING,
        db_index=True,
    )
    is_verified = models.BooleanField(default=False, db_index=True)
    is_featured = models.BooleanField(default=False, db_index=True)
    is_demo = models.BooleanField(default=False, db_index=True)

    submitted_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='submitted_websites',
    )
    admin_feedback = models.TextField(max_length=1000, blank=True)
    outbound_clicks_count = models.PositiveIntegerField(default=0, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    updated_at = models.DateTimeField(auto_now=True)
    approved_at = models.DateTimeField(null=True, blank=True, db_index=True)

    class Meta:
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['status', '-created_at']),
            models.Index(fields=['status', 'category']),
            models.Index(fields=['status', '-outbound_clicks_count']),
        ]

    def save(self, *args, **kwargs):
        if not self.slug:
            base = slugify(self.name) or 'website'
            slug = base
            counter = 1
            while Website.objects.filter(slug=slug).exclude(pk=self.pk).exists():
                slug = f'{base}-{counter}'
                counter += 1
            self.slug = slug
        if self.url:
            parsed = urlparse(self.url)
            self.domain = (parsed.netloc or '').lower().lstrip('www.')
        super().save(*args, **kwargs)

    def __str__(self):
        return f'{self.name} ({self.domain})'


class Review(models.Model):
    website = models.ForeignKey(
        Website, on_delete=models.CASCADE, related_name='reviews'
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='reviews'
    )
    rating = models.PositiveSmallIntegerField(
        validators=[MinValueValidator(1), MaxValueValidator(5)]
    )
    title = models.CharField(max_length=150)
    body = models.TextField()
    is_deleted = models.BooleanField(default=False, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at']
        constraints = [
            models.UniqueConstraint(
                fields=['website', 'user'],
                condition=models.Q(is_deleted=False),
                name='unique_active_review_per_user_website',
            )
        ]

    def __str__(self):
        return f'{self.website.name} - {self.rating}/5 by {self.user}'


class UserProfile(models.Model):
    class Role(models.TextChoices):
        USER = 'user', 'User'
        PRIMARY_OWNER = 'primary_owner', 'Primary Owner'
        SECONDARY_OWNER = 'secondary_owner', 'Secondary Owner'
        OWNER = 'owner', 'Owner'

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='profile'
    )
    full_name = models.CharField(max_length=150, blank=True)
    bio = models.TextField(max_length=500, blank=True)
    avatar = models.ImageField(upload_to='avatars/', blank=True, null=True)
    avatar_url = models.URLField(max_length=500, blank=True)
    role = models.CharField(
        max_length=20, choices=Role.choices, default=Role.USER, db_index=True
    )
    owner_permissions = models.JSONField(default=dict, blank=True)
    owner_appointed_at = models.DateTimeField(null=True, blank=True)
    last_admin_activity_at = models.DateTimeField(null=True, blank=True)
    firebase_uid = models.CharField(
        max_length=128, unique=True, null=True, blank=True, db_index=True
    )
    auth_provider = models.CharField(max_length=30, default='local')
    preferences = models.JSONField(default=dict, blank=True)
    email_verified = models.BooleanField(default=False)
    email_verification_token = models.CharField(max_length=128, blank=True, db_index=True)
    email_verification_sent_at = models.DateTimeField(null=True, blank=True)
    password_reset_token = models.CharField(max_length=128, blank=True, db_index=True)
    password_reset_sent_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f'Profile({self.user.username})'


class Bookmark(models.Model):
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='bookmarks'
    )
    website = models.ForeignKey(
        Website, on_delete=models.CASCADE, related_name='bookmarked_by'
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']
        constraints = [
            models.UniqueConstraint(
                fields=['user', 'website'],
                name='unique_bookmark_per_user_website',
            )
        ]


class WebsiteClick(models.Model):
    website = models.ForeignKey(
        Website, on_delete=models.CASCADE, related_name='clicks'
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='website_clicks',
    )
    ip_hash = models.CharField(max_length=64, blank=True)
    user_agent = models.CharField(max_length=300, blank=True)
    clicked_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ['-clicked_at']


class WebsiteReport(models.Model):
    class Reason(models.TextChoices):
        BROKEN_LINK = 'broken_link', 'Broken Link'
        MISLEADING = 'misleading', 'Misleading Information'
        SPAM = 'spam', 'Spam'
        FRAUDULENT = 'fraudulent', 'Suspicious or Fraudulent'
        INAPPROPRIATE = 'inappropriate', 'Inappropriate Content'
        OTHER = 'other', 'Other'

    class Status(models.TextChoices):
        OPEN = 'open', 'Open'
        REVIEWED = 'reviewed', 'Reviewed'
        RESOLVED = 'resolved', 'Resolved'
        DISMISSED = 'dismissed', 'Dismissed'

    website = models.ForeignKey(
        Website, on_delete=models.CASCADE, related_name='reports'
    )
    review = models.ForeignKey(
        Review,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name='reports',
    )
    reporter = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='reports_filed',
    )
    reason = models.CharField(max_length=30, choices=Reason.choices, default=Reason.OTHER)
    details = models.TextField(max_length=1500, blank=True)
    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.OPEN, db_index=True
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']


class UserRecentlyViewed(models.Model):
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='recently_viewed'
    )
    website = models.ForeignKey(
        Website, on_delete=models.CASCADE, related_name='viewed_by'
    )
    viewed_at = models.DateTimeField(auto_now=True, db_index=True)

    class Meta:
        ordering = ['-viewed_at']
        constraints = [
            models.UniqueConstraint(
                fields=['user', 'website'],
                name='unique_recently_viewed_user_website',
            )
        ]


class ContactMessage(models.Model):
    name = models.CharField(max_length=120)
    email = models.EmailField()
    subject = models.CharField(max_length=200)
    message = models.TextField(max_length=3000)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']


class AdminAction(models.Model):
    admin_user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        related_name='admin_actions',
    )
    action_type = models.CharField(max_length=60, db_index=True)
    target_type = models.CharField(max_length=60)
    target_id = models.PositiveIntegerField(null=True, blank=True)
    summary = models.CharField(max_length=300)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ['-created_at']


class SecurityEvent(models.Model):
    class Severity(models.TextChoices):
        LOW = 'low', 'Low'
        MEDIUM = 'medium', 'Medium'
        HIGH = 'high', 'High'

    class Status(models.TextChoices):
        UNRESOLVED = 'unresolved', 'Unresolved'
        REVIEWED = 'reviewed', 'Reviewed'
        RESOLVED = 'resolved', 'Resolved'

    event_id = models.CharField(max_length=32, unique=True, db_index=True)
    severity = models.CharField(
        max_length=16, choices=Severity.choices, default=Severity.LOW, db_index=True
    )
    event_type = models.CharField(max_length=80, db_index=True)
    endpoint = models.CharField(max_length=200, db_index=True)
    source_ip_hash = models.CharField(max_length=64, blank=True, db_index=True)
    user_identifier = models.CharField(max_length=150, blank=True)
    description = models.TextField(max_length=1000)
    action_taken = models.CharField(max_length=300)
    alert_sent = models.BooleanField(default=False)
    alert_status = models.CharField(max_length=40, default='not_required')
    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.UNRESOLVED, db_index=True
    )
    owner_notes = models.TextField(max_length=1500, blank=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['severity', '-created_at']),
            models.Index(fields=['event_type', 'endpoint', '-created_at']),
        ]


class UserChangeAuditLog(models.Model):
    target_user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='profile_audit_logs',
    )
    owner_user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        related_name='owner_profile_edits',
    )
    field_name = models.CharField(max_length=80)
    previous_value = models.TextField(max_length=500, blank=True)
    new_value = models.TextField(max_length=500, blank=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ['-created_at']


class UserNotification(models.Model):
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='notifications',
    )
    title = models.CharField(max_length=150)
    message = models.TextField(max_length=500)
    is_read = models.BooleanField(default=False, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ['-created_at']


class OwnerInvitation(models.Model):
    class Status(models.TextChoices):
        PENDING = 'pending', 'Pending'
        ACCEPTED = 'accepted', 'Accepted'
        REVOKED = 'revoked', 'Revoked'
        EXPIRED = 'expired', 'Expired'

    email = models.EmailField(db_index=True)
    target_role = models.CharField(
        max_length=20,
        choices=[
            (UserProfile.Role.PRIMARY_OWNER, 'Primary Owner'),
            (UserProfile.Role.SECONDARY_OWNER, 'Secondary Owner'),
        ],
        default=UserProfile.Role.SECONDARY_OWNER,
    )
    permissions = models.JSONField(default=dict, blank=True)
    token_hash = models.CharField(max_length=64, unique=True)
    invited_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        related_name='sent_owner_invitations',
    )
    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.PENDING, db_index=True
    )
    expires_at = models.DateTimeField()
    accepted_at = models.DateTimeField(null=True, blank=True)
    accepted_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='accepted_owner_invitations',
    )
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ['-created_at']


class OwnerAuditLog(models.Model):
    actor = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        related_name='owner_audit_actions',
    )
    action = models.CharField(max_length=60, db_index=True)
    affected_user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='owner_audit_targets',
    )
    affected_email = models.EmailField(blank=True)
    previous_level = models.CharField(max_length=30, blank=True)
    new_level = models.CharField(max_length=30, blank=True)
    details = models.JSONField(default=dict, blank=True)
    success = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ['-created_at']
