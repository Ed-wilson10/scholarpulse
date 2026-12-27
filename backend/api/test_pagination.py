"""Pagination and filtering coverage for the public opportunities endpoint.

The dataset has 65 active, future-dated listings and one inactive scholarship.
Only the 65th active listing (the target) is an active scholarship, and it sits
last in the known ``deadline`` and ``title`` sorts, beyond the first 60-item
page. The inactive scholarship mirrors the target's filter values so that any
leak would show up immediately.
"""

from datetime import date, datetime, timedelta, timezone as dt_timezone

from django.utils import timezone
from rest_framework.test import APITestCase

from .models import Opportunity

PAGE_SIZE = 60
ACTIVE_COUNT = 65
TARGET_SLUG = "pagination-scholarship-065"
TARGET_TAG = "women-in-stem"
TARGET_COUNTRY = "Rwanda"
INACTIVE_SLUG = "inactive-pagination-scholarship"

KINDS = ["exchange", "tech", "internship", "graduate", "linkedin"]
STUDY_LEVELS = ["masters", "undergraduate", "phd", "training", "any"]
FUNDING = ["full", "partial", "stipend", "paid", "free"]
LEVELS = [
    ["100", "200"],
    ["200", "300"],
    ["300", "400"],
    ["400"],
    ["100", "200", "300", "400"],
]

CREATED_OLDEST = datetime(2026, 1, 1, 8, 0, tzinfo=dt_timezone.utc)
CREATED_MIDDLE = datetime(2026, 1, 2, 8, 0, tzinfo=dt_timezone.utc)
CREATED_NEWEST = datetime(2026, 1, 3, 8, 0, tzinfo=dt_timezone.utc)


def _slug_for(i):
    return TARGET_SLUG if i == ACTIVE_COUNT else f"pagination-opportunity-{i:03d}"


def _deadline_for(i, today):
    """Future deadlines grouped into ties; the target (65) is strictly latest."""
    if i <= 20:
        return today + timedelta(days=10)
    if i <= 54:
        return today + timedelta(days=15)
    if i <= 64:
        return today + timedelta(days=20)
    return today + timedelta(days=30)


class OpportunityPaginationTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        today = timezone.localdate()

        active = []
        for i in range(1, ACTIVE_COUNT):
            active.append(
                Opportunity(
                    title=f"Pagination Opportunity {i:03d}",
                    slug=_slug_for(i),
                    provider="Pagination Provider",
                    kind=KINDS[(i - 1) % len(KINDS)],
                    summary=f"Future-dated listing {i:03d} used to check pagination.",
                    levels=LEVELS[(i - 1) % len(LEVELS)],
                    study_level=STUDY_LEVELS[(i - 1) % len(STUDY_LEVELS)],
                    funding=FUNDING[(i - 1) % len(FUNDING)],
                    countries="Ghana",
                    deadline=_deadline_for(i, today),
                    tags=["sprint-1"],
                    featured=False,
                    is_active=True,
                )
            )
        active.append(
            Opportunity(
                title="Pagination Scholarship 065",
                slug=TARGET_SLUG,
                provider="Pagination Provider",
                kind="scholarship",
                summary="Fully funded advanced research scholarship.",
                levels=["400"],
                study_level="phd",
                funding="partial",
                countries=TARGET_COUNTRY,
                deadline=_deadline_for(ACTIVE_COUNT, today),
                tags=["sprint-1", TARGET_TAG],
                featured=True,
                is_active=True,
            )
        )
        Opportunity.objects.bulk_create(active)

        cls.inactive = Opportunity.objects.create(
            title="Inactive Pagination Scholarship",
            slug=INACTIVE_SLUG,
            provider="Pagination Provider",
            kind="scholarship",
            summary="Hidden scholarship that must never be listed.",
            levels=["400"],
            study_level="phd",
            funding="partial",
            countries=f"Ghana, {TARGET_COUNTRY}",
            deadline=today + timedelta(days=5),
            tags=["sprint-1", TARGET_TAG],
            featured=True,
            is_active=False,
        )

        # Three tie groups for ``-created_at`` ordering. The oldest group
        # (listings 1-30) straddles the page boundary at position 60.
        Opportunity.objects.filter(
            slug__in=[_slug_for(i) for i in range(1, 31)]
        ).update(created_at=CREATED_OLDEST)
        Opportunity.objects.filter(
            slug__in=[_slug_for(i) for i in range(31, 61)]
        ).update(created_at=CREATED_MIDDLE)
        Opportunity.objects.filter(
            slug__in=[_slug_for(i) for i in range(61, 66)]
        ).update(created_at=CREATED_NEWEST)

        active_qs = Opportunity.objects.filter(is_active=True)
        cls.active_ids = set(active_qs.values_list("id", flat=True))
        cls.target_id = active_qs.get(slug=TARGET_SLUG).id

    def _get_page(self, params=None):
        response = self.client.get("/api/opportunities/", params or {})
        self.assertEqual(response.status_code, 200, response.content)
        return response.json()

    def _assert_complete_pagination(self, params):
        """Both pages together must hold every active listing exactly once."""
        page1 = self._get_page(params)
        page2 = self._get_page({**params, "page": 2})

        self.assertEqual(page1["count"], ACTIVE_COUNT)
        self.assertEqual(page2["count"], ACTIVE_COUNT)
        self.assertEqual(len(page1["results"]), PAGE_SIZE)
        self.assertEqual(len(page2["results"]), ACTIVE_COUNT - PAGE_SIZE)
        self.assertIsNotNone(page1["next"])
        self.assertIsNone(page1["previous"])
        self.assertIsNotNone(page2["previous"])
        self.assertIsNone(page2["next"])

        ids = [item["id"] for item in page1["results"] + page2["results"]]
        slugs = [item["slug"] for item in page1["results"] + page2["results"]]
        self.assertEqual(len(ids), ACTIVE_COUNT)
        self.assertEqual(len(set(ids)), ACTIVE_COUNT)
        self.assertEqual(set(ids), self.active_ids)
        self.assertNotIn(self.inactive.id, ids)
        self.assertNotIn(INACTIVE_SLUG, slugs)

        beyond_last = self.client.get("/api/opportunities/", {**params, "page": 3})
        self.assertEqual(beyond_last.status_code, 404)
        return page1["results"], page2["results"]

    def test_default_listing_returns_65_distinct_active_ids_across_pages(self):
        page1, page2 = self._assert_complete_pagination({})

        self.assertEqual(len({item["id"] for item in page1} & {item["id"] for item in page2}), 0)
        self.assertNotIn(TARGET_SLUG, [item["slug"] for item in page1])
        self.assertEqual(page2[-1]["slug"], TARGET_SLUG)

        repeat = self._get_page({})
        self.assertEqual([item["id"] for item in repeat["results"]], [item["id"] for item in page1])

    def test_deadline_ordering_splits_tied_dates_across_the_page_boundary(self):
        today = timezone.localdate()
        tied_deadline = today + timedelta(days=20)

        page1, page2 = self._assert_complete_pagination({"ordering": "deadline"})
        combined = page1 + page2
        deadlines = [date.fromisoformat(item["deadline"]) for item in combined]
        self.assertEqual(deadlines, sorted(deadlines))
        self.assertEqual(combined[-1]["slug"], TARGET_SLUG)

        tied_ids = set(
            Opportunity.objects.filter(is_active=True, deadline=tied_deadline)
            .values_list("id", flat=True)
        )
        self.assertEqual(len(tied_ids), 10)
        page1_tied = {
            item["id"] for item in page1 if date.fromisoformat(item["deadline"]) == tied_deadline
        }
        page2_tied = {
            item["id"] for item in page2 if date.fromisoformat(item["deadline"]) == tied_deadline
        }
        # 6 tied listings close page 1 and the remaining 4 open page 2.
        self.assertEqual(len(page1_tied), 6)
        self.assertEqual(len(page2_tied), 4)
        self.assertFalse(page1_tied & page2_tied)
        self.assertEqual(page1_tied | page2_tied, tied_ids)
        self.assertEqual(deadlines[54:60], [tied_deadline] * 6)
        self.assertEqual(deadlines[60:64], [tied_deadline] * 4)

        again1 = self._get_page({"ordering": "deadline"})
        again2 = self._get_page({"ordering": "deadline", "page": 2})
        self.assertEqual([item["id"] for item in again1["results"]], [item["id"] for item in page1])
        self.assertEqual([item["id"] for item in again2["results"]], [item["id"] for item in page2])

    def test_newest_first_deadline_ordering_splits_tied_dates_across_the_boundary(self):
        today = timezone.localdate()
        tied_deadline = today + timedelta(days=10)

        page1, page2 = self._assert_complete_pagination({"ordering": "-deadline"})
        combined = page1 + page2
        deadlines = [date.fromisoformat(item["deadline"]) for item in combined]
        self.assertEqual(deadlines, sorted(deadlines, reverse=True))
        self.assertEqual(combined[0]["slug"], TARGET_SLUG)

        tied_ids = set(
            Opportunity.objects.filter(is_active=True, deadline=tied_deadline)
            .values_list("id", flat=True)
        )
        self.assertEqual(len(tied_ids), 20)
        page1_tied = {
            item["id"] for item in page1 if date.fromisoformat(item["deadline"]) == tied_deadline
        }
        page2_tied = {
            item["id"] for item in page2 if date.fromisoformat(item["deadline"]) == tied_deadline
        }
        self.assertEqual(len(page1_tied), 15)
        self.assertEqual(len(page2_tied), 5)
        self.assertFalse(page1_tied & page2_tied)
        self.assertEqual(page1_tied | page2_tied, tied_ids)
        self.assertTrue(all(item["deadline"] == str(tied_deadline) for item in page2))

    def test_newest_created_at_ordering_splits_tied_dates_across_the_boundary(self):
        page1, page2 = self._assert_complete_pagination({"ordering": "-created_at"})
        combined = page1 + page2

        created_map = dict(
            Opportunity.objects.filter(is_active=True).values_list("id", "created_at")
        )
        timestamps = [created_map[item["id"]] for item in combined]
        self.assertEqual(timestamps, sorted(timestamps, reverse=True))

        newest_ids = {
            item["id"]
            for item in combined
            if created_map[item["id"]] == CREATED_NEWEST
        }
        oldest_ids = {
            item["id"]
            for item in combined
            if created_map[item["id"]] == CREATED_OLDEST
        }
        self.assertEqual(len(newest_ids), 5)
        self.assertEqual(len(oldest_ids), 30)
        newest_active_ids = set(
            Opportunity.objects.filter(is_active=True, created_at=CREATED_NEWEST)
            .values_list("id", flat=True)
        )
        self.assertEqual({item["id"] for item in page1[:5]}, newest_active_ids)

        page1_oldest = {item["id"] for item in page1 if created_map[item["id"]] == CREATED_OLDEST}
        page2_oldest = {item["id"] for item in page2 if created_map[item["id"]] == CREATED_OLDEST}
        self.assertEqual(len(page1_oldest), 25)
        self.assertEqual(len(page2_oldest), 5)
        self.assertFalse(page1_oldest & page2_oldest)
        self.assertEqual(page1_oldest | page2_oldest, oldest_ids)

    def test_title_ordering_returns_every_listing_in_ascending_order(self):
        page1, page2 = self._assert_complete_pagination({"ordering": "title"})
        combined = page1 + page2
        titles = [item["title"] for item in combined]
        self.assertEqual(titles, sorted(titles))
        self.assertEqual(
            titles[:3],
            [
                "Pagination Opportunity 001",
                "Pagination Opportunity 002",
                "Pagination Opportunity 003",
            ],
        )
        self.assertEqual(
            titles[59:61],
            ["Pagination Opportunity 060", "Pagination Opportunity 061"],
        )
        self.assertEqual(combined[-1]["slug"], TARGET_SLUG)

    def test_kind_filter_reaches_the_65th_listing_with_count_one(self):
        payload = self._get_page({"kind": "scholarship"})
        self.assertEqual(payload["count"], 1)
        self.assertEqual(len(payload["results"]), 1)
        self.assertEqual(payload["results"][0]["slug"], TARGET_SLUG)
        self.assertIsNone(payload["next"])
        self.assertIsNone(payload["previous"])
        second_page = self.client.get(
            "/api/opportunities/", {"kind": "scholarship", "page": 2}
        )
        self.assertEqual(second_page.status_code, 404)

        unfiltered_page1 = self._get_page({"ordering": "deadline"})
        unfiltered_page2 = self._get_page({"ordering": "deadline", "page": 2})
        self.assertNotIn(TARGET_SLUG, [item["slug"] for item in unfiltered_page1["results"]])
        self.assertEqual(unfiltered_page2["results"][-1]["slug"], TARGET_SLUG)

    def test_combined_filters_narrow_to_target_on_first_filtered_page(self):
        params = {
            "kind": "scholarship",
            "study_level": "phd",
            "funding": "partial",
            "level": "400",
            "featured": "true",
            "open": "open",
        }
        payload = self._get_page(params)
        self.assertEqual(payload["count"], 1)
        self.assertEqual([item["slug"] for item in payload["results"]], [TARGET_SLUG])

        without_kind = self._get_page({k: v for k, v in params.items() if k != "kind"})
        self.assertEqual(without_kind["count"], 1)
        self.assertEqual([item["slug"] for item in without_kind["results"]], [TARGET_SLUG])

    def test_combined_filters_return_the_expected_subset(self):
        params = {
            "kind": "internship",
            "study_level": "phd",
            "funding": "stipend",
            "level": "400",
            "open": "open",
            "ordering": "deadline",
        }
        payload = self._get_page(params)
        expected_slugs = {f"pagination-opportunity-{i:03d}" for i in range(3, 64, 5)}

        self.assertEqual(payload["count"], 13)
        self.assertIsNone(payload["next"])
        self.assertIsNone(payload["previous"])
        slugs = [item["slug"] for item in payload["results"]]
        self.assertEqual(len(slugs), 13)
        self.assertEqual(set(slugs), expected_slugs)
        self.assertNotIn(TARGET_SLUG, slugs)
        deadlines = [date.fromisoformat(item["deadline"]) for item in payload["results"]]
        self.assertEqual(deadlines, sorted(deadlines))

    def test_tag_search_finds_target_on_first_filtered_page(self):
        payload = self._get_page({"q": TARGET_TAG})
        self.assertEqual(payload["count"], 1)
        self.assertEqual([item["slug"] for item in payload["results"]], [TARGET_SLUG])
        self.assertEqual(payload["results"][0]["id"], self.target_id)

    def test_country_search_finds_target_on_first_filtered_page(self):
        payload = self._get_page({"q": TARGET_COUNTRY})
        self.assertEqual(payload["count"], 1)
        self.assertEqual([item["slug"] for item in payload["results"]], [TARGET_SLUG])
        self.assertEqual(payload["results"][0]["id"], self.target_id)

    def test_tag_search_paginates_all_65_active_listings(self):
        page1, page2 = self._assert_complete_pagination({"q": "sprint-1"})
        self.assertEqual(len(page1), 60)
        self.assertEqual(len(page2), 5)

    def test_country_search_paginates_64_matches_and_excludes_target_and_inactive(self):
        page1 = self._get_page({"q": "Ghana"})
        page2 = self._get_page({"q": "Ghana", "page": 2})

        self.assertEqual(page1["count"], 64)
        self.assertEqual(page2["count"], 64)
        self.assertEqual(len(page1["results"]), 60)
        self.assertEqual(len(page2["results"]), 4)
        ids = [item["id"] for item in page1["results"] + page2["results"]]
        self.assertEqual(len(set(ids)), 64)
        self.assertEqual(set(ids), self.active_ids - {self.target_id})
        self.assertNotIn(self.inactive.id, ids)

    def test_combined_filters_with_tag_or_country_search_reach_target(self):
        base = {
            "kind": "scholarship",
            "study_level": "phd",
            "funding": "partial",
            "level": "400",
            "open": "open",
        }
        for q in (TARGET_TAG, TARGET_COUNTRY):
            with self.subTest(q=q):
                payload = self._get_page({**base, "q": q})
                self.assertEqual(payload["count"], 1)
                self.assertEqual([item["slug"] for item in payload["results"]], [TARGET_SLUG])

    def test_inactive_scholarship_is_excluded_from_listings_search_and_detail(self):
        self.assertFalse(self.inactive.is_active)

        # It shares every filter value with the target and would match if active.
        payload = self._get_page({"featured": "true"})
        self.assertEqual(payload["count"], 1)
        self.assertEqual([item["slug"] for item in payload["results"]], [TARGET_SLUG])

        for q in ("Inactive", TARGET_TAG, TARGET_COUNTRY, "sprint-1"):
            with self.subTest(q=q):
                results = self._get_page({"q": q})["results"]
                self.assertNotIn(INACTIVE_SLUG, [item["slug"] for item in results])

        detail = self.client.get(f"/api/opportunities/{INACTIVE_SLUG}/")
        self.assertEqual(detail.status_code, 404)
