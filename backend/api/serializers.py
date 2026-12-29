from decimal import Decimal

from django.contrib.auth.models import User
from rest_framework import serializers

from .models import Category, ChatLog, NewsletterSubscriber, Opportunity, Profile


class CategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = Category
        fields = ["id", "name", "slug", "color", "icon", "description"]


class OpportunityListSerializer(serializers.ModelSerializer):
    category = CategorySerializer(read_only=True)
    days_left = serializers.ReadOnlyField()
    is_open = serializers.ReadOnlyField()

    class Meta:
        model = Opportunity
        fields = [
            "id", "title", "slug", "provider", "kind", "category", "summary",
            "levels", "study_level", "funding", "countries", "host_country",
            "deadline", "days_left", "is_open", "application_url", "image_url",
            "tags", "featured", "verified",
        ]


class OpportunityDetailSerializer(OpportunityListSerializer):
    class Meta(OpportunityListSerializer.Meta):
        fields = OpportunityListSerializer.Meta.fields + [
            "description", "eligibility", "documents", "source_url", "views",
            "created_at", "updated_at",
        ]


class AdminOpportunitySerializer(serializers.ModelSerializer):
    category_id = serializers.PrimaryKeyRelatedField(
        queryset=Category.objects.all(), source="category", allow_null=True, required=False
    )

    class Meta:
        model = Opportunity
        fields = [
            "id", "title", "slug", "provider", "kind", "category_id", "summary",
            "description", "eligibility", "documents", "levels", "study_level",
            "funding", "countries", "host_country", "deadline", "application_url",
            "source_url", "image_url", "tags", "featured", "is_active", "verified",
            "views", "created_at", "updated_at",
        ]
        read_only_fields = ["id", "slug", "views", "created_at", "updated_at"]


class StringListField(serializers.Field):
    """Trim, drop blanks and de-duplicate a JSON list of strings."""

    default_error_messages = {
        "not_a_list": "Expected a list of strings.",
        "invalid_item": "Each item must be a string.",
        "item_too_long": "Each item must be at most {max_length} characters.",
        "too_many": "Provide at most {max_items} items.",
    }

    def __init__(self, max_length=80, max_items=30, **kwargs):
        self.max_length = max_length
        self.max_items = max_items
        super().__init__(**kwargs)

    def to_internal_value(self, data):
        if not isinstance(data, list):
            self.fail("not_a_list")
        cleaned = []
        seen = set()
        for item in data:
            if not isinstance(item, str):
                self.fail("invalid_item")
            value = item.strip()
            if not value:
                continue
            if len(value) > self.max_length:
                self.fail("item_too_long", max_length=self.max_length)
            if value in seen:
                continue
            if len(cleaned) >= self.max_items:
                self.fail("too_many", max_items=self.max_items)
            seen.add(value)
            cleaned.append(value)
        return cleaned

    def to_representation(self, value):
        if not isinstance(value, list):
            return []
        items = []
        seen = set()
        for item in value:
            if not isinstance(item, str):
                continue
            cleaned = item.strip()
            if cleaned and cleaned not in seen:
                seen.add(cleaned)
                items.append(cleaned)
        return items


def _format_decimal(value):
    return format(value.normalize(), "f")


class ProfileSerializer(serializers.ModelSerializer):
    gpa = serializers.DecimalField(
        max_digits=5,
        decimal_places=2,
        min_value=Decimal("0"),
        max_value=Decimal("999.99"),
        coerce_to_string=False,
        required=False,
        allow_null=True,
    )
    grading_scale = serializers.DecimalField(
        max_digits=5,
        decimal_places=2,
        min_value=Decimal("0.01"),
        max_value=Decimal("999.99"),
        coerce_to_string=False,
        required=False,
        allow_null=True,
    )
    interests = StringListField(required=False)
    preferred_destinations = StringListField(required=False)
    funding_preferences = StringListField(required=False)
    onboarding_completed = serializers.BooleanField(read_only=True)
    completion_percentage = serializers.IntegerField(read_only=True)
    missing_fields = serializers.ListField(child=serializers.CharField(), read_only=True)

    class Meta:
        model = Profile
        fields = [
            "university",
            "programme",
            "level",
            "qualifications",
            "gpa",
            "grading_scale",
            "nationality",
            "country_of_residence",
            "phone",
            "interests",
            "preferred_destinations",
            "funding_preferences",
            "onboarding_status",
            "onboarding_completed",
            "completion_percentage",
            "missing_fields",
        ]
        read_only_fields = ["onboarding_completed", "completion_percentage", "missing_fields"]

    def validate(self, attrs):
        errors = {}
        instance = self.instance

        current_status = getattr(instance, "onboarding_status", "not_started")
        requested_status = attrs.get("onboarding_status")
        if current_status == "completed" and requested_status and requested_status != "completed":
            errors["onboarding_status"] = ["Completed onboarding cannot be reset."]
        elif current_status != "completed" and requested_status == "not_started":
            errors["onboarding_status"] = [
                "Onboarding status can only be set to in_progress, skipped or completed."
            ]

        gpa_supplied = "gpa" in attrs
        scale_supplied = "grading_scale" in attrs
        gpa = attrs["gpa"] if gpa_supplied else getattr(instance, "gpa", None)
        scale = (
            attrs["grading_scale"] if scale_supplied else getattr(instance, "grading_scale", None)
        )
        if gpa is not None:
            if scale is None:
                errors["grading_scale"] = [
                    "A grading scale is required when a GPA is provided."
                ]
            elif gpa > scale:
                target = "gpa" if gpa_supplied else "grading_scale"
                errors[target] = [
                    f"GPA must be between 0 and the grading scale maximum ({_format_decimal(scale)})."
                ]

        if errors:
            raise serializers.ValidationError(errors)
        return attrs

    def update(self, instance, validated_data):
        requested_status = validated_data.pop("onboarding_status", None)
        data_fields = set(validated_data)
        current_status = instance.onboarding_status or "not_started"

        if current_status == "completed":
            next_status = "completed"
        elif requested_status:
            next_status = requested_status
        elif data_fields and current_status in ("not_started", "skipped"):
            next_status = "in_progress"
        else:
            next_status = current_status

        for field, value in validated_data.items():
            setattr(instance, field, value)
        instance.onboarding_status = next_status
        instance.save()
        return instance


class UserSerializer(serializers.ModelSerializer):
    profile = ProfileSerializer(required=False)
    saved = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = ["id", "email", "first_name", "last_name", "is_staff", "date_joined", "profile", "saved"]
        # /api/auth/me/ lets a student update their own names and profile only;
        # identity and privilege fields must never be writable from the client.
        read_only_fields = ["id", "email", "is_staff", "date_joined"]

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        nested = self.fields.get("profile")
        if nested is not None and self.instance is not None:
            # Nested serializers do not inherit the parent instance, but
            # profile validation needs the stored values for partial updates.
            nested.instance = getattr(self.instance, "profile", None)

    def get_saved(self, obj):
        if not hasattr(obj, "profile"):
            return []
        return list(obj.profile.saved.values_list("slug", flat=True))

    def update(self, instance, validated_data):
        profile_data = validated_data.pop("profile", None)
        instance = super().update(instance, validated_data)
        if profile_data:
            profile, _ = Profile.objects.get_or_create(user=instance)
            ProfileSerializer().update(profile, profile_data)
            # The nested field was validated against the previously cached
            # profile instance, so point the reverse relation at the saved one.
            instance._state.fields_cache["profile"] = profile
        return instance


class RegisterSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(min_length=8, write_only=True)
    first_name = serializers.CharField(max_length=80)
    last_name = serializers.CharField(max_length=80)
    university = serializers.CharField(max_length=160, required=False, allow_blank=True)
    level = serializers.ChoiceField(choices=Profile.LEVEL_CHOICES, required=False)

    def validate_email(self, value):
        if User.objects.filter(username__iexact=value).exists():
            raise serializers.ValidationError("An account with this email already exists.")
        return value.lower()

    def create(self, validated_data):
        email = validated_data["email"]
        user = User.objects.create_user(
            username=email,
            email=email,
            password=validated_data["password"],
            first_name=validated_data["first_name"],
            last_name=validated_data["last_name"],
        )
        Profile.objects.create(
            user=user,
            university=validated_data.get("university") or "University of Cape Coast",
            level=validated_data.get("level") or "400",
        )
        return user


class GoogleAuthSerializer(serializers.Serializer):
    credential = serializers.CharField(max_length=8192)


class LogoutSerializer(serializers.Serializer):
    refresh = serializers.CharField(max_length=8192)


class NewsletterSerializer(serializers.ModelSerializer):
    class Meta:
        model = NewsletterSubscriber
        fields = ["id", "email", "created_at"]
        read_only_fields = ["id", "created_at"]


class ChatLogSerializer(serializers.ModelSerializer):
    class Meta:
        model = ChatLog
        fields = ["id", "message", "answer", "intent", "created_at"]


class ChatRequestSerializer(serializers.Serializer):
    message = serializers.CharField(max_length=1000)
