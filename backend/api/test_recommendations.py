import datetime as dt
from datetime import timedelta

from django.contrib.auth.models import User
from django.utils import timezone
from django.utils.text import slugify
from rest_framework.test import APITestCase
from rest_framework_simplejwt.tokens import AccessToken

from .models import Category, Opportunity, Profile

URL = "/api/recommendations/"


class RecommendationApiTests(APITestCase):
    def setUp(self):
        self.category = Category.objects.create(name="Masters", slug="masters")
        self.today = timezone.localdate()

    # ------------------------------------------------------------------ helpers

    def make_opportunity(self, title, *, levels=None, funding="full", host_country="", tags=None, deadline=None, is_active=True, summary="", provider="Test Provider", category=None, description="", eligibility=""):
        return Opportunity.objects.create(
            title=title,
            slug=slugify(title),
            provider=provider,
            kind="scholarship",
            category=category if category is not None else self.category,
            summary=summary or f"About {title}.",
            description=description,
            eligibility=eligibility,
            levels=list(levels) if levels is not None else ["400"],
            study_level="masters",
            funding=funding,
            countries="Ghana",
            host_country=host_country,
            deadline=deadline,
            tags=list(tags or []),
            is_active=is_active,
        )

    def make_student(self, email="student@example.com", *, level="400", interests=None, destinations=None, funding=None, with_profile=True, password=None):
        if password is None:
            user = User.objects.create(username=email, email=email)
        else:
            user = User.objects.create_user(username=email, email=email, password=password)
        if with_profile:
            Profile.objects.create(
                user=user,
                level=level,
                interests=list(interests or []),
                preferred_destinations=list(destinations or []),
                funding_preferences=list(funding or []),
            )
        return user

    def get_for(self, user, query=""):
        self.client.force_authenticate(user)
        response = self.client.get(f"{URL}{query}")
        self.client.force_authenticate(None)
        return response

    def results_for(self, user, query=""):
        response = self.get_for(user, query)
        self.assertEqual(response.status_code, 200, response.content)
        return response.json()

    # ------------------------------------------------------------ auth + shape

    def test_recommendations_require_authentication(self):
        response = self.client.get(URL)
        self.assertEqual(response.status_code, 401, response.content)

    def test_jwt_access_works_and_expired_access_is_rejected(self):
        user = self.make_student("jwt@example.com", level="400", password="Student12345!")
        login = self.client.post(
            "/api/auth/login/",
            {"username": "jwt@example.com", "password": "Student12345!"},
            format="json",
        )
        self.assertEqual(login.status_code, 200, login.content)
        access = login.json()["access"]

        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {access}")
        ok = self.client.get(URL)
        self.assertEqual(ok.status_code, 200, ok.content)
        self.assertEqual(ok.json(), {"count": 0, "results": []})

        expired = AccessToken(access)
        expired.set_exp(lifetime=dt.timedelta(seconds=-5))
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {expired}")
        denied = self.client.get(URL)
        self.assertEqual(denied.status_code, 401, denied.content)

    def test_full_match_returns_opportunity_payload_score_and_reasons(self):
        self.make_opportunity(
            "UK Technology Masters",
            levels=["400"],
            funding="full",
            host_country="United Kingdom",
            tags=["technology"],
            deadline=self.today + timedelta(days=30),
            description="Guaranteed eligibility and winning odds for one winner.",
            eligibility="Only one winner; guaranteed funding.",
        )
        student = self.make_student(
            level="400",
            interests=["Technology"],
            destinations=["UK"],
            funding=["Full tuition"],
        )

        body = self.results_for(student)
        self.assertEqual(body["count"], 1)
        self.assertEqual(len(body["results"]), 1)
        match = body["results"][0]
        self.assertEqual(match["score"], 9)
        self.assertEqual(
            match["reasons"],
            [
                "Matches your level: Level 400",
                "Matches your interest: Technology",
                "Matches your destination preference: United Kingdom",
                "Matches your funding preference: Full tuition (Fully funded)",
            ],
        )

        opportunity = match["opportunity"]
        self.assertEqual(opportunity["slug"], "uk-technology-masters")
        self.assertEqual(
            set(opportunity),
            {
                "id", "title", "slug", "provider", "kind", "category", "summary",
                "levels", "study_level", "funding", "countries", "host_country",
                "deadline", "days_left", "is_open", "application_url", "image_url",
                "tags", "featured", "verified",
            },
        )
        self.assertTrue(opportunity["is_open"])
        self.assertEqual(opportunity["days_left"], 30)

        lower = " ".join(match["reasons"]).lower()
        for forbidden in ("eligible", "eligibility", "guarantee", "odds", "chance", "win", "winner"):
            self.assertNotIn(forbidden, lower)

    # ----------------------------------------------------- distinct profiles

    def test_distinct_profiles_get_different_rankings(self):
        self.make_opportunity(
            "Design Paid Internship",
            levels=["100"],
            funding="paid",
            host_country="Ghana",
            tags=["design"],
            deadline=self.today + timedelta(days=10),
        )
        self.make_opportunity(
            "AI Masters in Europe",
            levels=["400"],
            funding="full",
            host_country="European Union",
            tags=["ai"],
            deadline=self.today + timedelta(days=20),
        )
        designer = self.make_student(
            "designer@example.com",
            level="100",
            interests=["Design"],
            destinations=["Ghana"],
            funding=["Paid internship"],
        )
        engineer = self.make_student(
            "engineer@example.com",
            level="400",
            interests=["AI"],
            destinations=["Europe"],
            funding=["Fully funded"],
        )

        design_body = self.results_for(designer)
        self.assertEqual(design_body["count"], 1)
        self.assertEqual(
            design_body["results"][0]["opportunity"]["slug"],
            "design-paid-internship",
        )
        self.assertEqual(design_body["results"][0]["score"], 9)

        ai_body = self.results_for(engineer)
        self.assertEqual(ai_body["count"], 1)
        self.assertEqual(
            ai_body["results"][0]["opportunity"]["slug"],
            "ai-masters-in-europe",
        )
        self.assertEqual(ai_body["results"][0]["score"], 9)

    def test_multiple_matching_interests_each_add_points_and_reasons(self):
        self.make_opportunity(
            "Technology and AI Programme",
            levels=["400"],
            summary="Hands-on technology and ai training.",
            tags=["technology"],
            host_country="Ghana",
            deadline=self.today + timedelta(days=5),
        )
        student = self.make_student(
            level="400", interests=["Technology", "AI", "Cooking"]
        )

        body = self.results_for(student)
        self.assertEqual(body["count"], 1)
        match = body["results"][0]
        self.assertEqual(match["score"], 7)
        self.assertEqual(
            match["reasons"],
            [
                "Matches your level: Level 400",
                "Matches your interest: Technology",
                "Matches your interest: AI",
            ],
        )

    # ------------------------------------------------------- preference changes

    def test_preference_changes_update_matches_and_reasons(self):
        self.make_opportunity(
            "Technology Masters",
            levels=["400"],
            tags=["technology"],
            host_country="United Kingdom",
            funding="full",
            deadline=self.today + timedelta(days=30),
        )
        self.make_opportunity(
            "Public Health Grant",
            levels=["400"],
            summary="A public-health programme.",
            host_country="Canada",
            funding="partial",
            deadline=self.today + timedelta(days=30),
        )

        register = self.client.post(
            "/api/auth/register/",
            {
                "email": "changer@example.com",
                "password": "Student12345!",
                "first_name": "Ama",
                "last_name": "Mensah",
            },
            format="json",
        )
        self.assertEqual(register.status_code, 201, register.content)
        login = self.client.post(
            "/api/auth/login/",
            {"username": "changer@example.com", "password": "Student12345!"},
            format="json",
        )
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {login.json()['access']}")

        first_save = self.client.patch(
            "/api/auth/me/",
            {
                "profile": {
                    "level": "400",
                    "interests": ["Technology"],
                    "preferred_destinations": ["United Kingdom"],
                    "funding_preferences": ["Full tuition"],
                }
            },
            format="json",
        )
        self.assertEqual(first_save.status_code, 200, first_save.content)
        first = self.client.get(URL)
        self.assertEqual(first.status_code, 200, first.content)
        first_body = first.json()
        self.assertEqual(first_body["results"][0]["opportunity"]["slug"], "technology-masters")
        self.assertEqual(first_body["results"][0]["score"], 9)
        self.assertEqual(first_body["count"], 2)
        self.assertEqual(first_body["results"][1]["score"], 3)

        second_save = self.client.patch(
            "/api/auth/me/",
            {
                "profile": {
                    "level": "100",
                    "interests": ["Public health"],
                    "preferred_destinations": ["Canada"],
                    "funding_preferences": ["Partial funding"],
                }
            },
            format="json",
        )
        self.assertEqual(second_save.status_code, 200, second_save.content)
        second = self.client.get(URL)
        self.assertEqual(second.status_code, 200, second.content)
        second_body = second.json()
        self.assertEqual(second_body["count"], 1)
        match = second_body["results"][0]
        self.assertEqual(match["opportunity"]["slug"], "public-health-grant")
        self.assertEqual(match["score"], 6)
        self.assertEqual(
            match["reasons"],
            [
                "Matches your interest: Public health",
                "Matches your destination preference: Canada",
                "Matches your funding preference: Partial funding (Partial funding)",
            ],
        )

    # -------------------------------------------------------- incomplete / none

    def test_incomplete_profile_ranks_only_on_filled_fields(self):
        self.make_opportunity(
            "Level 300 Scholarship",
            levels=["300"],
            host_country="Ghana",
            funding="full",
            deadline=self.today + timedelta(days=10),
        )
        self.make_opportunity(
            "Level 100 Scholarship",
            levels=["100"],
            host_country="Ghana",
            funding="full",
            deadline=self.today + timedelta(days=10),
        )
        student = self.make_student(level="300")

        body = self.results_for(student)
        self.assertEqual(body["count"], 1)
        match = body["results"][0]
        self.assertEqual(match["opportunity"]["slug"], "level-300-scholarship")
        self.assertEqual(match["score"], 3)
        self.assertEqual(match["reasons"], ["Matches your level: Level 300"])

    def test_student_without_profile_or_preferences_gets_empty_results(self):
        self.make_opportunity(
            "Unrelated Scholarship",
            levels=["400"],
            host_country="Ghana",
            funding="full",
            deadline=self.today + timedelta(days=10),
        )

        no_profile = self.make_student("noprofile@example.com", with_profile=False)
        body = self.results_for(no_profile)
        self.assertEqual(body, {"count": 0, "results": []})
        self.assertFalse(Profile.objects.filter(user=no_profile).exists())

        blank = self.make_student("blank@example.com", level="")
        self.assertEqual(self.results_for(blank), {"count": 0, "results": []})

        unmatched = self.make_student(
            "unmatched@example.com",
            level="200",
            interests=["Marine Biology"],
            destinations=["Mars"],
            funding=["Free"],
        )
        self.assertEqual(self.results_for(unmatched), {"count": 0, "results": []})

    # ------------------------------------------- rolling deadlines + expiry + active

    def test_only_active_open_opportunities_are_considered(self):
        self.make_opportunity(
            "Future Scholarship",
            levels=["400"],
            deadline=self.today + timedelta(days=5),
        )
        self.make_opportunity(
            "Deadline Today Scholarship",
            levels=["400"],
            deadline=self.today,
        )
        self.make_opportunity("Rolling Scholarship", levels=["400"], deadline=None)
        self.make_opportunity(
            "Expired Scholarship",
            levels=["400"],
            deadline=self.today - timedelta(days=1),
        )
        self.make_opportunity(
            "Inactive Future Scholarship",
            levels=["400"],
            deadline=self.today + timedelta(days=10),
            is_active=False,
        )
        self.make_opportunity(
            "Inactive Rolling Scholarship",
            levels=["400"],
            deadline=None,
            is_active=False,
        )
        student = self.make_student(level="400")

        body = self.results_for(student)
        self.assertEqual(body["count"], 3)
        by_slug = {item["opportunity"]["slug"]: item for item in body["results"]}
        self.assertEqual(
            set(by_slug),
            {"future-scholarship", "deadline-today-scholarship", "rolling-scholarship"},
        )
        self.assertNotIn("expired-scholarship", by_slug)
        self.assertNotIn("inactive-future-scholarship", by_slug)
        self.assertNotIn("inactive-rolling-scholarship", by_slug)
        rolling = by_slug["rolling-scholarship"]["opportunity"]
        self.assertTrue(rolling["is_open"])
        self.assertIsNone(rolling["deadline"])
        self.assertIsNone(rolling["days_left"])
        self.assertEqual(by_slug["deadline-today-scholarship"]["opportunity"]["days_left"], 0)

    def test_stable_ties_use_score_then_deadline_then_pk_with_rolling_last(self):
        self.make_opportunity("Rolling Tie", levels=["400"], deadline=None)
        self.make_opportunity(
            "Later Tie", levels=["400"], deadline=self.today + timedelta(days=30)
        )
        self.make_opportunity(
            "Sooner Tie", levels=["400"], deadline=self.today + timedelta(days=10)
        )
        self.make_opportunity(
            "Zeta Tie", levels=["400"], deadline=self.today + timedelta(days=20)
        )
        self.make_opportunity(
            "Alpha Tie", levels=["400"], deadline=self.today + timedelta(days=20)
        )
        self.make_opportunity(
            "High Score Rolling",
            levels=["400"],
            tags=["technology"],
            deadline=None,
        )
        student = self.make_student(level="400", interests=["Technology"])

        expected = [
            "high-score-rolling",
            "sooner-tie",
            "zeta-tie",
            "alpha-tie",
            "later-tie",
            "rolling-tie",
        ]
        first = self.results_for(student)
        second = self.results_for(student)
        self.assertEqual(
            [item["opportunity"]["slug"] for item in first["results"]], expected
        )
        self.assertEqual(first, second)
        self.assertEqual(
            [item["score"] for item in first["results"]], [5, 3, 3, 3, 3, 3]
        )

    # ---------------------------------------------------------- destination aliases

    def test_destination_preference_aliases(self):
        cases = [
            ("UK", "United Kingdom", True),
            ("United Kingdom", "United Kingdom", True),
            ("USA", "United States", True),
            ("us", "United States", True),
            ("Europe", "European Union", True),
            ("EU", "European Union", True),
            ("European Union", "European Union", True),
            ("Ghana, Canada", "Canada", True),
            ("Canada", "Ghana", False),
            ("Ghana", "United Kingdom", False),
        ]
        for index, (preference, host_country, should_match) in enumerate(cases):
            with self.subTest(preference=preference, host_country=host_country):
                Opportunity.objects.all().delete()
                self.make_opportunity(
                    f"Destination Test {index}",
                    levels=[],
                    host_country=host_country,
                    funding="free",
                    deadline=self.today + timedelta(days=10),
                )
                student = self.make_student(
                    f"dest{index}@example.com",
                    level="",
                    destinations=[preference],
                )
                body = self.results_for(student)
                if should_match:
                    self.assertEqual(body["count"], 1)
                    self.assertEqual(body["results"][0]["score"], 2)
                    self.assertEqual(
                        body["results"][0]["reasons"],
                        [f"Matches your destination preference: {host_country}"],
                    )
                else:
                    self.assertEqual(body, {"count": 0, "results": []})

    # ---------------------------------------------------------- funding keywords

    def test_funding_preference_keywords(self):
        cases = [
            ("Fully funded", "full", True),
            ("Full tuition", "full", True),
            ("Partial funding", "partial", True),
            ("Partially funded", "partial", True),
            ("Stipend", "stipend", True),
            ("Monthly allowance", "stipend", True),
            ("Paid internship", "paid", True),
            ("Free training", "free", True),
            ("No fee", "free", True),
            ("Funding", "full", False),
            ("Unpaid", "paid", False),
            ("Stipend", "full", False),
            ("Tuition", "full", False),
        ]
        labels = dict(Opportunity.FUNDING_CHOICES)
        for index, (preference, funding, should_match) in enumerate(cases):
            with self.subTest(preference=preference, funding=funding):
                Opportunity.objects.all().delete()
                self.make_opportunity(
                    f"Funding Test {index}",
                    levels=[],
                    funding=funding,
                    host_country="",
                    deadline=self.today + timedelta(days=10),
                )
                student = self.make_student(
                    f"funding{index}@example.com",
                    level="",
                    funding=[preference],
                )
                body = self.results_for(student)
                if should_match:
                    self.assertEqual(body["count"], 1)
                    self.assertEqual(body["results"][0]["score"], 2)
                    self.assertEqual(
                        body["results"][0]["reasons"],
                        [f"Matches your funding preference: {preference} ({labels[funding]})"],
                    )
                else:
                    self.assertEqual(body, {"count": 0, "results": []})

    # --------------------------------------------------------- interest matching

    def test_interest_matching_is_word_aware_and_uses_listing_fields(self):
        self.make_opportunity(
            "ALX Programme",
            levels=[],
            tags=["ai"],
            funding="free",
            deadline=self.today + timedelta(days=10),
        )
        self.make_opportunity(
            "Paid Training Programme",
            levels=[],
            summary="A paid training programme.",
            tags=["training"],
            funding="paid",
            deadline=self.today + timedelta(days=10),
        )
        self.make_opportunity(
            "Community Grant",
            levels=[],
            summary="A public-health programme for graduates.",
            funding="full",
            deadline=self.today + timedelta(days=10),
        )
        self.make_opportunity(
            "Wellbeing Grant",
            levels=[],
            provider="Ghana Health Service",
            funding="full",
            deadline=self.today + timedelta(days=10),
        )
        tech_category = Category.objects.create(name="Tech Training", slug="tech-training")
        self.make_opportunity(
            "General Programme",
            levels=[],
            category=tech_category,
            funding="full",
            deadline=self.today + timedelta(days=10),
        )

        ai_student = self.make_student("ai@example.com", level="", interests=["AI"])
        ai_body = self.results_for(ai_student)
        self.assertEqual(ai_body["count"], 1)
        self.assertEqual(ai_body["results"][0]["opportunity"]["slug"], "alx-programme")
        self.assertEqual(ai_body["results"][0]["reasons"], ["Matches your interest: AI"])

        health_student = self.make_student(
            "health@example.com", level="", interests=["Public health", "health", "tech"]
        )
        health_body = self.results_for(health_student)
        slugs = {item["opportunity"]["slug"] for item in health_body["results"]}
        self.assertEqual(slugs, {"community-grant", "wellbeing-grant", "general-programme"})
        reasons_by_slug = {
            item["opportunity"]["slug"]: item["reasons"] for item in health_body["results"]
        }
        self.assertEqual(
            reasons_by_slug["community-grant"],
            ["Matches your interest: Public health", "Matches your interest: health"],
        )
        self.assertEqual(reasons_by_slug["wellbeing-grant"], ["Matches your interest: health"])
        self.assertEqual(reasons_by_slug["general-programme"], ["Matches your interest: tech"])

    # --------------------------------------------------------- account isolation

    def test_account_isolation_and_read_only_behaviour(self):
        tech = self.make_opportunity(
            "Technology Masters",
            levels=["400"],
            tags=["technology"],
            host_country="United Kingdom",
            funding="full",
            deadline=self.today + timedelta(days=10),
        )
        self.make_opportunity(
            "Nursing Degree",
            levels=["200"],
            tags=["nursing"],
            host_country="Canada",
            funding="free",
            deadline=self.today + timedelta(days=10),
        )
        student_a = self.make_student(
            "a@example.com",
            level="400",
            interests=["Technology"],
            destinations=["United Kingdom"],
            funding=["Full tuition"],
        )
        student_b = self.make_student(
            "b@example.com",
            level="200",
            interests=["Nursing"],
            destinations=["Canada"],
            funding=["Free"],
        )

        # Save an opportunity for A and snapshot the profile.
        self.client.force_authenticate(student_a)
        saved = self.client.post("/api/saved/technology-masters/")
        self.assertEqual(saved.status_code, 200, saved.content)
        self.client.force_authenticate(None)
        profile_a = student_a.profile
        before = (
            profile_a.level,
            list(profile_a.interests),
            list(profile_a.preferred_destinations),
            list(profile_a.funding_preferences),
            list(profile_a.saved.values_list("slug", flat=True)),
        )

        body_a = self.results_for(student_a)
        self.assertEqual(body_a["count"], 1)
        self.assertEqual(body_a["results"][0]["opportunity"]["slug"], "technology-masters")
        # Asking for another user's id in the query string cannot change the account.
        same_a = self.results_for(student_a, f"?user_id={student_b.id}")
        self.assertEqual(body_a, same_a)
        self.assertNotIn("Nursing", str(body_a))

        body_b = self.results_for(student_b)
        self.assertEqual(body_b["count"], 1)
        self.assertEqual(body_b["results"][0]["opportunity"]["slug"], "nursing-degree")
        self.assertEqual(body_b["results"][0]["score"], 9)

        # Changing B's profile affects B only.
        self.client.force_authenticate(student_b)
        changed = self.client.patch(
            "/api/auth/me/",
            {
                "profile": {
                    "level": "400",
                    "interests": ["Technology"],
                    "preferred_destinations": ["United Kingdom"],
                    "funding_preferences": ["Full tuition"],
                }
            },
            format="json",
        )
        self.assertEqual(changed.status_code, 200, changed.content)
        self.client.force_authenticate(None)
        after_b = self.results_for(student_b)
        self.assertEqual(after_b["count"], 1)
        self.assertEqual(after_b["results"][0]["opportunity"]["slug"], "technology-masters")
        self.assertEqual(after_b["results"][0]["score"], 9)

        profile_a.refresh_from_db()
        after = (
            profile_a.level,
            list(profile_a.interests),
            list(profile_a.preferred_destinations),
            list(profile_a.funding_preferences),
            list(profile_a.saved.values_list("slug", flat=True)),
        )
        self.assertEqual(before, after)
        self.assertEqual(
            self.results_for(student_a), body_a, "A's recommendations must not change"
        )
        self.assertEqual(Profile.objects.count(), 2)
        self.assertTrue(Profile.objects.get(user=student_a).saved.filter(pk=tech.pk).exists())

    # ------------------------------------------------------------------- limit

    def test_limit_defaults_bounds_and_count(self):
        for offset in (4, 1, 3, 2):
            self.make_opportunity(
                f"Match {offset}",
                levels=["400"],
                deadline=self.today + timedelta(days=offset),
            )
        student = self.make_student(level="400")

        default = self.results_for(student)
        self.assertEqual(default["count"], 4)
        self.assertEqual(
            [item["opportunity"]["slug"] for item in default["results"]],
            ["match-1", "match-2", "match-3", "match-4"],
        )

        limited = self.results_for(student, "?limit=2")
        self.assertEqual(limited["count"], 4)
        self.assertEqual(len(limited["results"]), 2)
        self.assertEqual(limited["results"], default["results"][:2])

        self.assertEqual(len(self.results_for(student, "?limit=20")["results"]), 4)
        self.assertEqual(len(self.results_for(student, "?limit=1")["results"]), 1)
        self.assertEqual(len(self.results_for(student, "?limit=")["results"]), 4)

        for bad_limit in ("0", "21", "-1", "abc", "2.5"):
            with self.subTest(limit=bad_limit):
                response = self.get_for(student, f"?limit={bad_limit}")
                self.assertEqual(response.status_code, 400, response.content)
                self.assertIn("limit", response.json()["detail"])
