"""Transparent rule-based recommendations for signed-in students (SCRUM-19).

The rule set is intentionally small and explainable: every point and reason
comes from a field on the student's own profile (SCRUM-13) compared with an
active, open opportunity. No AI service is used, and reasons never claim
eligibility, guaranteed funding or winning odds.
"""

import re
from datetime import date

from django.db.models import Q
from django.utils import timezone

from .models import Opportunity, Profile
from .serializers import OpportunityListSerializer

LEVEL_SCORE = 3
INTEREST_SCORE = 2
DESTINATION_SCORE = 2
FUNDING_SCORE = 2

DEFAULT_LIMIT = 6
MAX_LIMIT = 20

FUNDING_LABELS = dict(Opportunity.FUNDING_CHOICES)

# Free-form destination preferences (SCRUM-20 sends comma-separated values)
# are canonicalised before comparing with Opportunity.host_country.
DESTINATION_ALIASES = {
    "uk": "united kingdom",
    "u k": "united kingdom",
    "united kingdom": "united kingdom",
    "great britain": "united kingdom",
    "britain": "united kingdom",
    "usa": "united states",
    "u s": "united states",
    "u s a": "united states",
    "us": "united states",
    "united states": "united states",
    "united states of america": "united states",
    "america": "united states",
    "eu": "european union",
    "e u": "european union",
    "europe": "european union",
    "european union": "european union",
}

# Keyword patterns mapping free-form funding preferences to Opportunity.funding
# codes. Word boundaries avoid matching "unpaid" as "paid" or "partially" as
# "full".
FUNDING_PREFERENCE_PATTERNS = (
    ("full", re.compile(r"\b(?:full|fully)\b")),
    ("partial", re.compile(r"\bpartial(?:ly)?\b")),
    ("stipend", re.compile(r"\b(?:stipends?|allowances?)\b")),
    ("paid", re.compile(r"\b(?:paid|salary|salaried|compensation)\b")),
    ("free", re.compile(r"\b(?:free|no\s+fees?|no\s+cost|tuition\s+free)\b")),
)


def _normalise(value):
    """Lowercase text and collapse punctuation/whitespace for comparisons."""
    return " ".join(re.sub(r"[^a-z0-9]+", " ", str(value).lower()).split())


def _profile_list(profile, field):
    """Return trimmed, case-insensitively de-duplicated string items."""
    if profile is None:
        return []
    raw = getattr(profile, field, None)
    if not isinstance(raw, (list, tuple)):
        return []
    items = []
    seen = set()
    for item in raw:
        if not isinstance(item, str):
            continue
        cleaned = item.strip()
        key = cleaned.casefold()
        if cleaned and key not in seen:
            seen.add(key)
            items.append(cleaned)
    return items


def _split_places(value):
    return [
        part.strip()
        for part in re.split(r"\s*(?:,|;|/|&|\band\b)\s*", str(value), flags=re.IGNORECASE)
        if part.strip()
    ]


def _canonical_place(value):
    normalised = _normalise(value)
    return DESTINATION_ALIASES.get(normalised, normalised)


def _place_keys(value):
    keys = set()
    for part in _split_places(value):
        key = _canonical_place(part)
        if key:
            keys.add(key)
    return keys


def funding_codes_for_preference(preference):
    """Map one free-form funding preference string to listing funding codes."""
    text = _normalise(preference)
    if not text:
        return []
    return [code for code, pattern in FUNDING_PREFERENCE_PATTERNS if pattern.search(text)]


def _level_label(level):
    return dict(Profile.LEVEL_CHOICES).get(level, level)


def _opportunity_haystack(opportunity):
    category = opportunity.category
    parts = [
        opportunity.title,
        opportunity.summary,
        opportunity.provider,
        category.name if category else "",
        category.slug if category else "",
        " ".join(str(tag) for tag in (opportunity.tags or [])),
    ]
    return _normalise(" ".join(part for part in parts if part))


def _text_matches(term, haystack):
    normalised = _normalise(term)
    if not normalised or not haystack:
        return False
    return (
        re.search(rf"(?<![a-z0-9]){re.escape(normalised)}(?![a-z0-9])", haystack)
        is not None
    )


def score_opportunity(opportunity, profile):
    """Return ``(score, reasons)`` for one listing and one student profile.

    Rules:
    - profile.level in opportunity.levels: +3
    - each profile interest matching title/summary/tags/provider/category: +2
    - a preferred destination matching host_country (canonical aliases): +2
    - a funding preference keyword matching opportunity.funding: +2
    """
    if profile is None:
        return 0, []

    score = 0
    reasons = []

    level = str(getattr(profile, "level", "") or "").strip()
    levels = [
        str(item).strip() for item in (opportunity.levels or []) if str(item).strip()
    ]
    if level and level in levels:
        score += LEVEL_SCORE
        reasons.append(f"Matches your level: {_level_label(level)}")

    haystack = _opportunity_haystack(opportunity)
    for interest in _profile_list(profile, "interests"):
        if _text_matches(interest, haystack):
            score += INTEREST_SCORE
            reasons.append(f"Matches your interest: {interest}")

    host_country = str(opportunity.host_country or "").strip()
    host_keys = _place_keys(host_country)
    if host_keys:
        for destination in _profile_list(profile, "preferred_destinations"):
            if _place_keys(destination) & host_keys:
                score += DESTINATION_SCORE
                reasons.append(
                    f"Matches your destination preference: {host_country}"
                )
                break

    funding = str(opportunity.funding or "").strip().lower()
    if funding:
        for preference in _profile_list(profile, "funding_preferences"):
            if funding in funding_codes_for_preference(preference):
                score += FUNDING_SCORE
                label = FUNDING_LABELS.get(funding, funding)
                reasons.append(
                    f"Matches your funding preference: {preference} ({label})"
                )
                break

    return score, reasons


def open_opportunities(today=None):
    """Active listings that are open now (dated in the future or rolling)."""
    today = today or timezone.localdate()
    return (
        Opportunity.objects.filter(is_active=True)
        .filter(Q(deadline__gte=today) | Q(deadline__isnull=True))
        .select_related("category")
    )


def recommend_opportunities(profile, *, limit=DEFAULT_LIMIT, today=None):
    """Rank open opportunities for one profile with stable tie-breaking.

    Order: score descending, dated deadlines before rolling listings (deadline
    ascending), then primary key ascending. ``count`` is the total number of
    matches before ``limit`` is applied.
    """
    ranked = []
    for opportunity in open_opportunities(today=today):
        score, reasons = score_opportunity(opportunity, profile)
        if score <= 0:
            continue
        ranked.append((score, reasons, opportunity))

    ranked.sort(
        key=lambda row: (
            -row[0],
            0 if row[2].deadline is not None else 1,
            row[2].deadline or date.max,
            row[2].pk,
        )
    )

    return {
        "count": len(ranked),
        "results": [
            {
                "opportunity": OpportunityListSerializer(opportunity).data,
                "score": score,
                "reasons": reasons,
            }
            for score, reasons, opportunity in ranked[:limit]
        ],
    }
