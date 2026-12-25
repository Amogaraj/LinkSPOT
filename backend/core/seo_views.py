from django.conf import settings
from django.http import HttpResponse
from django.utils.html import escape

from .models import Website


def sitemap_xml_view(request):
    base_url = getattr(settings, 'FRONTEND_URL', 'http://localhost:5173').rstrip('/')
    static_paths = ['/', '/explore', '/submit', '/about', '/contact', '/help']

    urls = [f'<url><loc>{escape(base_url + path)}</loc></url>' for path in static_paths]

    approved = Website.objects.filter(status=Website.Status.APPROVED).only('slug', 'updated_at')
    for site in approved:
        lastmod = site.updated_at.strftime('%Y-%m-%d')
        urls.append(
            f'<url><loc>{escape(base_url)}/websites/{escape(site.slug)}</loc><lastmod>{lastmod}</lastmod></url>'
        )

    xml = (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        + '\n'.join(urls)
        + '\n</urlset>'
    )
    return HttpResponse(xml, content_type='application/xml')
