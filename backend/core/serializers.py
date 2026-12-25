from rest_framework import serializers
from .models import Category, Website


class CategorySerializer(serializers.ModelSerializer):
    website_count = serializers.IntegerField(read_only=True, default=0)

    class Meta:
        model = Category
        fields = [
            'id',
            'name',
            'slug',
            'description',
            'icon_name',
            'display_order',
            'website_count',
        ]


class WebsiteCardSerializer(serializers.ModelSerializer):
    category_name = serializers.CharField(source='category.name', read_only=True)
    category_slug = serializers.CharField(source='category.slug', read_only=True)
    average_rating = serializers.FloatField(read_only=True, allow_null=True)
    review_count = serializers.IntegerField(read_only=True, default=0)
    resolved_logo = serializers.SerializerMethodField()
    resolved_thumbnail = serializers.SerializerMethodField()

    class Meta:
        model = Website
        fields = [
            'id',
            'name',
            'slug',
            'domain',
            'category_name',
            'category_slug',
            'subcategory',
            'short_description',
            'resolved_logo',
            'resolved_thumbnail',
            'country',
            'is_verified',
            'is_featured',
            'is_demo',
            'is_free_service',
            'is_online_shopping',
            'is_international',
            'outbound_clicks_count',
            'average_rating',
            'review_count',
            'created_at',
            'approved_at',
        ]

    def get_resolved_logo(self, obj):
        if obj.logo:
            request = self.context.get('request')
            return request.build_absolute_uri(obj.logo.url) if request else obj.logo.url
        return obj.logo_url or None

    def get_resolved_thumbnail(self, obj):
        if obj.thumbnail:
            request = self.context.get('request')
            return request.build_absolute_uri(obj.thumbnail.url) if request else obj.thumbnail.url
        return obj.thumbnail_url or None
