from django.db import migrations
from django.utils import timezone


PRIMARY_EMAIL = 'amogaraj8@gmail.com'
SECONDARY_EMAIL = 's.nithishkumarnk15@gmail.com'

DEFAULT_SECONDARY_PERMS = {
    'manage_submissions': True,
    'manage_websites': True,
    'manage_users': True,
    'manage_reviews': True,
    'manage_reports': True,
    'manage_categories': True,
    'view_analytics': True,
    'view_security': True,
    'manage_settings': True,
}


def migrate_owner_hierarchy(apps, schema_editor):
    User = apps.get_model('auth', 'User')
    UserProfile = apps.get_model('core', 'UserProfile')
    now = timezone.now()

    # Demote obsolete owner accounts that are neither Primary nor default Secondary
    obsolete_profiles = UserProfile.objects.filter(
        role__in=['owner', 'primary_owner', 'secondary_owner']
    ).select_related('user')
    for profile in obsolete_profiles:
        email = (profile.user.email or '').strip().lower()
        if email not in (PRIMARY_EMAIL, SECONDARY_EMAIL):
            profile.role = 'user'
            profile.owner_permissions = {}
            profile.save(update_fields=['role', 'owner_permissions'])
            if profile.user.is_staff:
                profile.user.is_staff = False
                profile.user.save(update_fields=['is_staff'])

    # Promote existing Primary Owner if registered
    primary_user = User.objects.filter(email__iexact=PRIMARY_EMAIL).first()
    if primary_user:
        profile, _ = UserProfile.objects.get_or_create(
            user=primary_user,
            defaults={'full_name': primary_user.username},
        )
        profile.role = 'primary_owner'
        profile.owner_appointed_at = profile.owner_appointed_at or now
        profile.owner_permissions = dict(DEFAULT_SECONDARY_PERMS)
        profile.save(
            update_fields=['role', 'owner_appointed_at', 'owner_permissions']
        )
        if not primary_user.is_staff:
            primary_user.is_staff = True
            primary_user.save(update_fields=['is_staff'])

    # Set existing Secondary Owner if registered
    secondary_user = User.objects.filter(email__iexact=SECONDARY_EMAIL).first()
    if secondary_user:
        profile, _ = UserProfile.objects.get_or_create(
            user=secondary_user,
            defaults={'full_name': secondary_user.username},
        )
        profile.role = 'secondary_owner'
        profile.owner_appointed_at = profile.owner_appointed_at or now
        profile.owner_permissions = dict(DEFAULT_SECONDARY_PERMS)
        profile.save(
            update_fields=['role', 'owner_appointed_at', 'owner_permissions']
        )
        if not secondary_user.is_staff:
            secondary_user.is_staff = True
            secondary_user.save(update_fields=['is_staff'])


def reverse_noop(apps, schema_editor):
    pass


class Migration(migrations.Migration):
    dependencies = [
        ('core', '0010_userprofile_last_admin_activity_at_and_more'),
    ]

    operations = [
        migrations.RunPython(migrate_owner_hierarchy, reverse_noop),
    ]
