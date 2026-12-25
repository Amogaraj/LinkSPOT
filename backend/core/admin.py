from django.contrib import admin
from .models import Category, Review, Website, WebsiteClick


@admin.register(Category)
class CategoryAdmin(admin.ModelAdmin):
    list_display = ('name', 'slug', 'display_order', 'is_active')
    prepopulated_fields = {'slug': ('name',)}
    list_editable = ('display_order', 'is_active')


@admin.register(Website)
class WebsiteAdmin(admin.ModelAdmin):
    list_display = ('name', 'domain', 'category', 'country', 'status', 'is_verified', 'is_featured', 'outbound_clicks_count')
    list_filter = ('status', 'is_verified', 'is_featured', 'category', 'country')
    search_fields = ('name', 'domain', 'short_description')
    prepopulated_fields = {'slug': ('name',)}


@admin.register(Review)
class ReviewAdmin(admin.ModelAdmin):
    list_display = ('website', 'user', 'rating', 'title', 'is_deleted', 'created_at')
    list_filter = ('rating', 'is_deleted')


@admin.register(WebsiteClick)
class WebsiteClickAdmin(admin.ModelAdmin):
    list_display = ('website', 'user', 'clicked_at')
