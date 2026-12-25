import hashlib
import secrets
from datetime import timedelta

from django.conf import settings
from django.core.mail import send_mail
from django.utils import timezone

from .models import SecurityEvent

ALERT_COOLDOWN_MINUTES = 15


def _hash_ip(request) -> str:
    if not request:
        return ''
    forwarded = request.META.get('HTTP_X_FORWARDED_FOR', '')
    raw_ip = (forwarded.split(',')[0] if forwarded else request.META.get('REMOTE_ADDR', '')).strip()
    if not raw_ip:
        return ''
    return hashlib.sha256(raw_ip.encode('utf-8')).hexdigest()[:24]


def record_security_event(
    *,
    request=None,
    severity: str,
    event_type: str,
    endpoint: str,
    description: str,
    action_taken: str,
    user_identifier: str = '',
    recommended_action: str = 'Review event details in the LinkSPOT Owner Security Dashboard.',
) -> SecurityEvent:
    """
    Records a structured security event without storing secrets, passwords, or tokens,
    escalates repeated low-severity events, and sends deduplicated email alerts for
    medium- and high-severity incidents when email delivery is configured.
    """
    ip_hash = _hash_ip(request)
    now = timezone.now()

    # Escalate repeated low-severity events from the same source within 10 minutes
    effective_severity = severity
    if severity == SecurityEvent.Severity.LOW and ip_hash:
        recent_count = SecurityEvent.objects.filter(
            source_ip_hash=ip_hash,
            event_type=event_type,
            created_at__gte=now - timedelta(minutes=10),
        ).count()
        if recent_count >= 4:
            effective_severity = SecurityEvent.Severity.MEDIUM
            description = f'{description} (Repeated {recent_count + 1} times within 10 minutes)'

    event_id = f'SEC-{secrets.token_hex(4).upper()}'
    alert_sent = False
    alert_status = 'not_required'

    if effective_severity in (SecurityEvent.Severity.MEDIUM, SecurityEvent.Severity.HIGH):
        cooldown_cutoff = now - timedelta(minutes=ALERT_COOLDOWN_MINUTES)
        recently_alerted = SecurityEvent.objects.filter(
            event_type=event_type,
            endpoint=endpoint[:200],
            alert_sent=True,
            created_at__gte=cooldown_cutoff,
        ).exists()

        if recently_alerted:
            alert_status = 'cooldown_skipped'
        elif not getattr(settings, 'EMAIL_CONFIGURED', False):
            alert_status = 'email_not_configured'
        else:
            recipient = getattr(settings, 'SECURITY_ALERT_EMAIL', 's.nithishkumarnk15@gmail.com')
            body = (
                f'Alert Severity: {effective_severity.upper()}\n'
                f'Event Type: {event_type}\n'
                f'Timestamp (UTC): {now.strftime("%Y-%m-%d %H:%M:%S UTC")}\n'
                f'Affected Endpoint: {endpoint[:200]}\n'
                f'Sanitized Source IP Hash: {ip_hash or "unavailable"}\n'
                f'Event ID: {event_id}\n\n'
                f'Description:\n{description[:1000]}\n\n'
                f'Action Taken:\n{action_taken[:300]}\n\n'
                f'Recommended Owner Action:\n{recommended_action}\n'
            )
            try:
                send_mail(
                    subject='[LinkSPOT Security Alert] Suspicious Activity Detected',
                    message=body,
                    from_email=settings.DEFAULT_FROM_EMAIL,
                    recipient_list=[recipient],
                    fail_silently=False,
                )
                alert_sent = True
                alert_status = 'sent'
            except Exception:
                alert_status = 'failed'

    return SecurityEvent.objects.create(
        event_id=event_id,
        severity=effective_severity,
        event_type=event_type[:80],
        endpoint=endpoint[:200],
        source_ip_hash=ip_hash,
        user_identifier=user_identifier[:150],
        description=description[:1000],
        action_taken=action_taken[:300],
        alert_sent=alert_sent,
        alert_status=alert_status,
    )
