from datetime import date, timedelta
from importlib import import_module

from django.apps import apps as global_apps
from django.contrib.auth.models import User
from rest_framework.test import APITestCase

from .models import Opportunity, Profile

FULL_PROFILE = {
    "university": "University of Ghana",
    "programme": "BSc Computer Science",
    "level": "300",
    "qualifications": "BSc, WASSCE",
    "gpa": "3.75",
    "grading_scale": "4.0",
    "nationality": "Ghanaian",
    "country_of_residence": "Ghana",
    "interests": ["Public health", "Engineering"],
    "preferred_destinations": ["Ghana", "Canada"],
    "funding_preferences": ["Full tuition", "Stipend"],
}

EXPECTED_MISSING_AFTER_DEFAULTS = [
    "programme",
    "qualifications",
    "gpa",
    "grading_scale",
    "nationality",
    "country_of_residence",
    "interests",
    "preferred_destinations",
    "funding_preferences",
]


class StudentProfileApiTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.student = User.objects.create_user(
            username="ama@example.com",
            email="ama@example.com",
            password="Student12345!",
            first_name="Ama",
            last_name="Mensah",
        )
        cls.other = User.objects.create_user(
            username="kofi@example.com",
            email="kofi@example.com",
            password="Student12345!",
            first_name="Kofi",
            last_name="Boateng",
        )
        Profile.objects.create(
            user=cls.student,
            university="University of Cape Coast",
            programme="BSc Nursing",
            level="200",
            nationality="Ghanaian",
        )
        Profile.objects.create(
            user=cls.other,
            university="KNUST",
            programme="BSc Architecture",
            level="400",
            nationality="Ghanaian",
        )

    def test_me_requires_authentication(self):
        self.assertEqual(self.client.get("/api/auth/me/").status_code, 401)
        self.assertEqual(
            self.client.patch("/api/auth/me/", {"profile": {"programme": "Law"}}, format="json").status_code,
            401,
        )

    def test_me_reads_and_updates_only_the_authenticated_account(self):
        self.client.force_authenticate(self.student)

        read = self.client.get("/api/auth/me/")
        self.assertEqual(read.status_code, 200)
        self.assertEqual(read.json()["email"], "ama@example.com")
        self.assertEqual(read.json()["profile"]["programme"], "BSc Nursing")
        self.assertNotIn("BSc Architecture", read.content.decode())

        updated = self.client.patch(
            "/api/auth/me/",
            {"first_name": "Ama", "profile": {"programme": "BSc Midwifery"}},
            format="json",
        )
        self.assertEqual(updated.status_code, 200, updated.content)
        self.assertEqual(updated.json()["profile"]["programme"], "BSc Midwifery")
        self.assertEqual(updated.json()["profile"]["university"], "University of Cape Coast")

        self.other.refresh_from_db()
        other_profile = Profile.objects.get(user=self.other)
        self.assertEqual(other_profile.programme, "BSc Architecture")
        self.assertEqual(other_profile.university, "KNUST")
        self.assertEqual(self.student.first_name, "Ama")

    def test_me_cannot_change_identity_or_privileged_user_fields(self):
        self.client.force_authenticate(self.student)
        original = self.student.date_joined

        response = self.client.patch(
            "/api/auth/me/",
            {
                "id": self.other.id,
                "email": "hacked@example.com",
                "is_staff": True,
                "date_joined": "2000-01-01T00:00:00Z",
                "first_name": "Ama",
                "profile": {"programme": "BSc Midwifery"},
            },
            format="json",
        )
        self.assertEqual(response.status_code, 200, response.content)
        body = response.json()
        self.assertEqual(body["id"], self.student.id)
        self.assertEqual(body["email"], "ama@example.com")
        self.assertFalse(body["is_staff"])
        self.assertEqual(body["profile"]["programme"], "BSc Midwifery")

        self.student.refresh_from_db()
        self.assertEqual(self.student.id, body["id"])
        self.assertEqual(self.student.email, "ama@example.com")
        self.assertEqual(self.student.username, "ama@example.com")
        self.assertFalse(self.student.is_staff)
        self.assertFalse(self.student.is_superuser)
        self.assertEqual(self.student.date_joined, original)
        self.assertEqual(Profile.objects.get(user=self.student).programme, "BSc Midwifery")

    def test_me_creates_a_profile_for_an_existing_user_without_one(self):
        legacy_user = User.objects.create_user(
            username="legacy@example.com",
            email="legacy@example.com",
            password="Student12345!",
        )
        self.assertFalse(Profile.objects.filter(user=legacy_user).exists())

        self.client.force_authenticate(legacy_user)
        response = self.client.get("/api/auth/me/")
        self.assertEqual(response.status_code, 200, response.content)
        profile = response.json()["profile"]
        self.assertEqual(profile["university"], "University of Cape Coast")
        self.assertEqual(profile["level"], "400")
        self.assertEqual(profile["onboarding_status"], "not_started")
        self.assertEqual(profile["completion_percentage"], 18)
        self.assertEqual(profile["missing_fields"], EXPECTED_MISSING_AFTER_DEFAULTS)
        self.assertTrue(Profile.objects.filter(user=legacy_user).exists())

    def test_partial_profile_save_preserves_other_fields_and_saved_opportunities(self):
        opportunity = Opportunity.objects.create(
            title="Profile Test Scholarship",
            slug="profile-test-scholarship",
            provider="Test Provider",
            summary="Used to verify saved opportunities survive profile saves.",
            deadline=date.today() + timedelta(days=30),
        )
        profile = Profile.objects.get(user=self.student)
        profile.interests = ["Nursing", "Public health"]
        profile.save()
        profile.saved.add(opportunity)
        self.client.force_authenticate(self.student)

        response = self.client.patch(
            "/api/auth/me/",
            {"profile": {"qualifications": "WASSCE, BSc Nursing"}},
            format="json",
        )
        self.assertEqual(response.status_code, 200, response.content)
        body = response.json()["profile"]
        self.assertEqual(body["qualifications"], "WASSCE, BSc Nursing")
        self.assertEqual(body["programme"], "BSc Nursing")
        self.assertEqual(body["university"], "University of Cape Coast")
        self.assertEqual(body["nationality"], "Ghanaian")
        self.assertEqual(body["interests"], ["Nursing", "Public health"])
        self.assertEqual(response.json()["saved"], ["profile-test-scholarship"])
        self.assertEqual(Profile.objects.get(user=self.student).saved.count(), 1)

    def test_full_profile_save_persists_all_fields_and_completion(self):
        self.client.force_authenticate(self.other)
        response = self.client.patch(
            "/api/auth/me/",
            {"profile": {**FULL_PROFILE, "onboarding_status": "completed"}},
            format="json",
        )
        self.assertEqual(response.status_code, 200, response.content)
        profile = response.json()["profile"]
        self.assertEqual(profile["university"], FULL_PROFILE["university"])
        self.assertEqual(profile["programme"], FULL_PROFILE["programme"])
        self.assertEqual(profile["level"], "300")
        self.assertEqual(profile["qualifications"], FULL_PROFILE["qualifications"])
        self.assertEqual(profile["gpa"], 3.75)
        self.assertEqual(profile["grading_scale"], 4.0)
        self.assertEqual(profile["nationality"], "Ghanaian")
        self.assertEqual(profile["country_of_residence"], "Ghana")
        self.assertEqual(profile["interests"], ["Public health", "Engineering"])
        self.assertEqual(profile["preferred_destinations"], ["Ghana", "Canada"])
        self.assertEqual(profile["funding_preferences"], ["Full tuition", "Stipend"])
        self.assertEqual(profile["completion_percentage"], 100)
        self.assertEqual(profile["missing_fields"], [])
        self.assertEqual(profile["onboarding_status"], "completed")
        self.assertTrue(profile["onboarding_completed"])

        read = self.client.get("/api/auth/me/").json()["profile"]
        for key in FULL_PROFILE:
            if key in ("gpa", "grading_scale"):
                continue
            self.assertEqual(read[key], FULL_PROFILE[key])
        self.assertEqual(read["completion_percentage"], 100)

    def test_completion_counts_empty_fields_and_zero_gpa(self):
        self.client.force_authenticate(self.student)
        before = self.client.get("/api/auth/me/").json()["profile"]
        # university + level + programme + nationality are filled (4/11 -> 36%).
        self.assertEqual(before["completion_percentage"], 36)
        self.assertEqual(
            before["missing_fields"],
            [
                "qualifications",
                "gpa",
                "grading_scale",
                "country_of_residence",
                "interests",
                "preferred_destinations",
                "funding_preferences",
            ],
        )

        partial = self.client.patch(
            "/api/auth/me/",
            {"profile": {"gpa": 0, "grading_scale": 4}},
            format="json",
        )
        self.assertEqual(partial.status_code, 200, partial.content)
        self.assertEqual(partial.json()["profile"]["gpa"], 0.0)
        self.assertEqual(partial.json()["profile"]["completion_percentage"], 55)
        self.assertNotIn("gpa", partial.json()["profile"]["missing_fields"])
        self.assertNotIn("grading_scale", partial.json()["profile"]["missing_fields"])

        cleared = self.client.patch(
            "/api/auth/me/",
            {
                "profile": {
                    "university": "",
                    "programme": "   ",
                    "interests": [],
                    "gpa": None,
                    "grading_scale": None,
                }
            },
            format="json",
        )
        self.assertEqual(cleared.status_code, 200, cleared.content)
        body = cleared.json()["profile"]
        self.assertEqual(body["university"], "")
        self.assertEqual(body["programme"], "")
        self.assertEqual(body["interests"], [])
        self.assertIsNone(body["gpa"])
        self.assertIsNone(body["grading_scale"])
        # level + nationality remain (2/11 -> 18%).
        self.assertEqual(body["completion_percentage"], 18)
        self.assertIn("university", body["missing_fields"])
        self.assertIn("programme", body["missing_fields"])
        self.assertIn("interests", body["missing_fields"])
        self.assertIn("gpa", body["missing_fields"])
        self.assertEqual(
            body["missing_fields"][:6],
            ["university", "programme", "qualifications", "gpa", "grading_scale", "country_of_residence"],
        )

    def test_gpa_bounds_against_scale_and_partial_updates(self):
        self.client.force_authenticate(self.other)
        profile_url = "/api/auth/me/"

        invalid_without_scale = self.client.patch(
            profile_url, {"profile": {"gpa": "3.0"}}, format="json"
        )
        self.assertEqual(invalid_without_scale.status_code, 400)
        self.assertIn("grading_scale", invalid_without_scale.json()["profile"])
        self.assertIsNone(Profile.objects.get(user=self.other).gpa)

        invalid_above_scale = self.client.patch(
            profile_url, {"profile": {"gpa": "4.1", "grading_scale": "4"}}, format="json"
        )
        self.assertEqual(invalid_above_scale.status_code, 400)
        self.assertIn("gpa", invalid_above_scale.json()["profile"])
        self.assertIsNone(Profile.objects.get(user=self.other).gpa)

        valid_upper_bound = self.client.patch(
            profile_url, {"profile": {"gpa": "4", "grading_scale": "4"}}, format="json"
        )
        self.assertEqual(valid_upper_bound.status_code, 200, valid_upper_bound.content)
        self.assertEqual(valid_upper_bound.json()["profile"]["gpa"], 4.0)

        valid_zero = self.client.patch(
            profile_url, {"profile": {"gpa": 0, "grading_scale": 4}}, format="json"
        )
        self.assertEqual(valid_zero.status_code, 200, valid_zero.content)
        self.assertEqual(valid_zero.json()["profile"]["gpa"], 0.0)

        valid_hundred = self.client.patch(
            profile_url, {"profile": {"gpa": 100, "grading_scale": 100}}, format="json"
        )
        self.assertEqual(valid_hundred.status_code, 200, valid_hundred.content)
        self.assertEqual(valid_hundred.json()["profile"]["grading_scale"], 100.0)

        # Now hold GPA 3.5 on a 4.0 scale and try to lower or remove the scale.
        seeded = self.client.patch(
            profile_url, {"profile": {"gpa": "3.5", "grading_scale": "4"}}, format="json"
        )
        self.assertEqual(seeded.status_code, 200, seeded.content)

        lower_scale = self.client.patch(
            profile_url, {"profile": {"grading_scale": "3"}}, format="json"
        )
        self.assertEqual(lower_scale.status_code, 400)
        self.assertIn("grading_scale", lower_scale.json()["profile"])
        stored = Profile.objects.get(user=self.other)
        self.assertEqual(stored.gpa, stored.gpa.__class__("3.5"))
        self.assertEqual(stored.grading_scale, stored.grading_scale.__class__("4"))

        cleared_scale = self.client.patch(
            profile_url, {"profile": {"grading_scale": None}}, format="json"
        )
        self.assertEqual(cleared_scale.status_code, 400)
        self.assertIn("grading_scale", cleared_scale.json()["profile"])

        # Partial GPA alone is checked against the existing scale.
        too_high_for_existing = self.client.patch(
            profile_url, {"profile": {"gpa": "4.5"}}, format="json"
        )
        self.assertEqual(too_high_for_existing.status_code, 400)
        self.assertIn("gpa", too_high_for_existing.json()["profile"])

        cleared_both = self.client.patch(
            profile_url, {"profile": {"gpa": None, "grading_scale": None}}, format="json"
        )
        self.assertEqual(cleared_both.status_code, 200, cleared_both.content)
        self.assertIsNone(cleared_both.json()["profile"]["gpa"])
        self.assertIsNone(cleared_both.json()["profile"]["grading_scale"])

    def test_invalid_gpa_and_scale_values_are_rejected(self):
        self.client.force_authenticate(self.other)
        url = "/api/auth/me/"
        cases = [
            ({"gpa": -1, "grading_scale": 4}, "gpa"),
            ({"gpa": "3.0", "grading_scale": 0}, "grading_scale"),
            ({"gpa": "3.0", "grading_scale": -5}, "grading_scale"),
            ({"gpa": "not-a-number", "grading_scale": 4}, "gpa"),
            ({"gpa": "3.0", "grading_scale": "four"}, "grading_scale"),
            ({"gpa": "3.999", "grading_scale": 4}, "gpa"),
            ({"gpa": "3.0", "grading_scale": 1000}, "grading_scale"),
            ({"gpa": 100.01, "grading_scale": 100}, "gpa"),
        ]
        for payload, expected_field in cases:
            with self.subTest(payload=payload):
                response = self.client.patch(url, {"profile": payload}, format="json")
                self.assertEqual(response.status_code, 400, response.content)
                self.assertIn(expected_field, response.json()["profile"])
        stored = Profile.objects.get(user=self.other)
        self.assertIsNone(stored.gpa)
        self.assertIsNone(stored.grading_scale)

    def test_invalid_text_fields_and_level_are_rejected_without_changes(self):
        self.client.force_authenticate(self.other)
        url = "/api/auth/me/"
        cases = [
            ("level", "500"),
            ("university", "x" * 161),
            ("programme", "x" * 161),
            ("qualifications", "x" * 241),
            ("nationality", "x" * 101),
            ("country_of_residence", "x" * 101),
            ("phone", "x" * 31),
        ]
        for field, value in cases:
            with self.subTest(field=field):
                response = self.client.patch(url, {"profile": {field: value}}, format="json")
                self.assertEqual(response.status_code, 400, response.content)
                self.assertIn(field, response.json()["profile"])
        stored = Profile.objects.get(user=self.other)
        self.assertEqual(stored.university, "KNUST")
        self.assertEqual(stored.programme, "BSc Architecture")
        self.assertEqual(stored.level, "400")
        self.assertEqual(stored.nationality, "Ghanaian")

    def test_list_fields_are_trimmed_deduplicated_and_validated(self):
        self.client.force_authenticate(self.other)
        url = "/api/auth/me/"

        normalized = self.client.patch(
            url,
            {
                "profile": {
                    "interests": [" Law", "Law", "", "   ", "Arts", "Arts "],
                    "preferred_destinations": [" Canada ", "Canada", "Ghana"],
                    "funding_preferences": ["Full tuition", "Stipend", "Full tuition"],
                }
            },
            format="json",
        )
        self.assertEqual(normalized.status_code, 200, normalized.content)
        body = normalized.json()["profile"]
        self.assertEqual(body["interests"], ["Law", "Arts"])
        self.assertEqual(body["preferred_destinations"], ["Canada", "Ghana"])
        self.assertEqual(body["funding_preferences"], ["Full tuition", "Stipend"])

        invalid_cases = [
            {"interests": "Law"},
            {"preferred_destinations": ["Ghana", 3]},
            {"funding_preferences": ["x" * 81]},
            {"interests": [f"Interest {n}" for n in range(31)]},
        ]
        for payload in invalid_cases:
            with self.subTest(payload=payload):
                response = self.client.patch(url, {"profile": payload}, format="json")
                self.assertEqual(response.status_code, 400, response.content)
                field = next(iter(payload))
                self.assertIn(field, response.json()["profile"])
        stored = Profile.objects.get(user=self.other)
        self.assertEqual(stored.interests, ["Law", "Arts"])
        self.assertEqual(stored.preferred_destinations, ["Canada", "Ghana"])
        self.assertEqual(stored.funding_preferences, ["Full tuition", "Stipend"])

        # Sending an empty list is how the editor clears a list field.
        cleared = self.client.patch(url, {"profile": {"interests": []}}, format="json")
        self.assertEqual(cleared.status_code, 200, cleared.content)
        self.assertEqual(cleared.json()["profile"]["interests"], [])
        self.assertIn("interests", cleared.json()["profile"]["missing_fields"])

    def test_text_values_are_trimmed_and_read_only_fields_are_ignored(self):
        self.client.force_authenticate(self.other)
        response = self.client.patch(
            "/api/auth/me/",
            {
                "profile": {
                    "university": "  University of Ghana  ",
                    "programme": "  BSc Computer Science  ",
                    "qualifications": "  WASSCE  ",
                    "nationality": "  Ghanaian  ",
                    "country_of_residence": "  Ghana  ",
                    "phone": "  +233201234567  ",
                    "completion_percentage": 100,
                    "missing_fields": [],
                    "onboarding_completed": True,
                }
            },
            format="json",
        )
        self.assertEqual(response.status_code, 200, response.content)
        body = response.json()["profile"]
        self.assertEqual(body["university"], "University of Ghana")
        self.assertEqual(body["programme"], "BSc Computer Science")
        self.assertEqual(body["qualifications"], "WASSCE")
        self.assertEqual(body["nationality"], "Ghanaian")
        self.assertEqual(body["country_of_residence"], "Ghana")
        self.assertEqual(body["phone"], "+233201234567")
        # university, programme, level, qualifications, nationality and residence (6/11).
        self.assertEqual(body["completion_percentage"], 55)
        self.assertFalse(body["onboarding_completed"])
        self.assertIn("gpa", body["missing_fields"])

    def test_onboarding_state_transitions_and_completed_is_terminal(self):
        user = User.objects.create_user(
            username="onboard@example.com",
            email="onboard@example.com",
            password="Student12345!",
        )
        self.client.force_authenticate(user)
        url = "/api/auth/me/"

        initial = self.client.get(url).json()["profile"]
        self.assertEqual(initial["onboarding_status"], "not_started")
        self.assertFalse(initial["onboarding_completed"])

        empty = self.client.patch(url, {"profile": {}}, format="json")
        self.assertEqual(empty.status_code, 200, empty.content)
        self.assertEqual(empty.json()["profile"]["onboarding_status"], "not_started")

        started = self.client.patch(url, {"profile": {"programme": "Law"}}, format="json")
        self.assertEqual(started.status_code, 200, started.content)
        self.assertEqual(started.json()["profile"]["onboarding_status"], "in_progress")

        skipped = self.client.patch(url, {"profile": {"onboarding_status": "skipped"}}, format="json")
        self.assertEqual(skipped.status_code, 200, skipped.content)
        self.assertEqual(skipped.json()["profile"]["onboarding_status"], "skipped")
        self.assertFalse(skipped.json()["profile"]["onboarding_completed"])

        resumed = self.client.patch(url, {"profile": {"interests": ["Law"]}}, format="json")
        self.assertEqual(resumed.status_code, 200, resumed.content)
        self.assertEqual(resumed.json()["profile"]["onboarding_status"], "in_progress")

        completed = self.client.patch(
            url, {"profile": {"onboarding_status": "completed"}}, format="json"
        )
        self.assertEqual(completed.status_code, 200, completed.content)
        self.assertEqual(completed.json()["profile"]["onboarding_status"], "completed")
        self.assertTrue(completed.json()["profile"]["onboarding_completed"])

        edited_after = self.client.patch(
            url, {"profile": {"qualifications": "LLB"}}, format="json"
        )
        self.assertEqual(edited_after.status_code, 200, edited_after.content)
        self.assertEqual(edited_after.json()["profile"]["onboarding_status"], "completed")

        for status in ("skipped", "in_progress", "not_started"):
            with self.subTest(status=status):
                reset = self.client.patch(url, {"profile": {"onboarding_status": status}}, format="json")
                self.assertEqual(reset.status_code, 400, reset.content)
                self.assertIn("onboarding_status", reset.json()["profile"])
        self.assertEqual(Profile.objects.get(user=user).onboarding_status, "completed")

        invalid = self.client.patch(
            url, {"profile": {"onboarding_status": "paused"}}, format="json"
        )
        self.assertEqual(invalid.status_code, 400)
        self.assertIn("onboarding_status", invalid.json()["profile"])

        fresh = User.objects.create_user(
            username="fresh@example.com", email="fresh@example.com", password="Student12345!"
        )
        self.client.force_authenticate(fresh)
        cannot_reset_to_not_started = self.client.patch(
            url, {"profile": {"onboarding_status": "not_started"}}, format="json"
        )
        self.assertEqual(cannot_reset_to_not_started.status_code, 400)
        self.assertIn("onboarding_status", cannot_reset_to_not_started.json()["profile"])

        direct_complete = self.client.patch(
            url, {"profile": {"onboarding_status": "completed"}}, format="json"
        )
        self.assertEqual(direct_complete.status_code, 200, direct_complete.content)
        self.assertEqual(direct_complete.json()["profile"]["onboarding_status"], "completed")

    def test_register_returns_extended_profile_state(self):
        response = self.client.post(
            "/api/auth/register/",
            {
                "email": "newprofile@example.com",
                "password": "NewStudent123!",
                "first_name": "Adwoa",
                "last_name": "Owusu",
                "university": "University of Ghana",
                "level": "200",
            },
            format="json",
        )
        self.assertEqual(response.status_code, 201, response.content)
        profile = response.json()["profile"]
        self.assertEqual(profile["university"], "University of Ghana")
        self.assertEqual(profile["level"], "200")
        self.assertEqual(profile["programme"], "")
        self.assertIsNone(profile["gpa"])
        self.assertIsNone(profile["grading_scale"])
        self.assertEqual(profile["interests"], [])
        self.assertEqual(profile["onboarding_status"], "not_started")
        self.assertFalse(profile["onboarding_completed"])
        self.assertEqual(profile["completion_percentage"], 18)
        self.assertEqual(profile["missing_fields"], EXPECTED_MISSING_AFTER_DEFAULTS)

    def test_legacy_profile_values_serialize_and_remain_editable(self):
        legacy = User.objects.create_user(
            username="old@example.com", email="old@example.com", password="Student12345!"
        )
        Profile.objects.create(
            user=legacy,
            university="",
            level="",
            phone="0240000000",
            interests=["Law"],
        )
        self.client.force_authenticate(legacy)

        read = self.client.get("/api/auth/me/")
        self.assertEqual(read.status_code, 200, read.content)
        profile = read.json()["profile"]
        self.assertEqual(profile["phone"], "0240000000")
        self.assertEqual(profile["interests"], ["Law"])
        self.assertEqual(profile["completion_percentage"], 9)
        self.assertEqual(
            profile["missing_fields"][:2],
            ["university", "programme"],
        )
        self.assertEqual(profile["onboarding_status"], "not_started")

        updated = self.client.patch(
            "/api/auth/me/",
            {"profile": {"university": "University of Education, Winneba", "level": "100"}},
            format="json",
        )
        self.assertEqual(updated.status_code, 200, updated.content)
        body = updated.json()["profile"]
        self.assertEqual(body["university"], "University of Education, Winneba")
        self.assertEqual(body["level"], "100")
        self.assertEqual(body["interests"], ["Law"])
        self.assertEqual(body["completion_percentage"], 27)
        self.assertEqual(body["onboarding_status"], "in_progress")

    def test_invalid_nested_profile_payload_returns_profile_errors(self):
        self.client.force_authenticate(self.student)

        bad_level = self.client.patch(
            "/api/auth/me/", {"profile": {"level": "999"}}, format="json"
        )
        self.assertEqual(bad_level.status_code, 400, bad_level.content)
        self.assertIn("level", bad_level.json()["profile"])

        bad_gpa = self.client.patch(
            "/api/auth/me/",
            {"profile": {"gpa": "4.5", "grading_scale": "4"}},
            format="json",
        )
        self.assertEqual(bad_gpa.status_code, 400, bad_gpa.content)
        self.assertIn("gpa", bad_gpa.json()["profile"])

        stored = Profile.objects.get(user=self.student)
        self.assertEqual(stored.level, "200")
        self.assertIsNone(stored.gpa)
        self.assertIsNone(stored.grading_scale)

    def test_migration_backfills_profiles_for_users_without_one(self):
        migration = import_module("api.migrations.0002_extend_student_profiles")
        legacy_users = [
            User.objects.create_user(
                username=f"migrate{n}@example.com",
                email=f"migrate{n}@example.com",
                password="Student12345!",
            )
            for n in range(2)
        ]
        for user in legacy_users:
            self.assertFalse(Profile.objects.filter(user=user).exists())

        migration.create_missing_profiles(global_apps, None)
        migration.create_missing_profiles(global_apps, None)

        for user in legacy_users:
            profiles = Profile.objects.filter(user=user)
            self.assertEqual(profiles.count(), 1)
            profile = profiles.get()
            self.assertEqual(profile.university, "University of Cape Coast")
            self.assertEqual(profile.level, "400")
            self.assertEqual(profile.onboarding_status, "not_started")
            self.assertEqual(profile.preferred_destinations, [])
            self.assertEqual(profile.funding_preferences, [])
            self.assertIsNone(profile.gpa)
            self.assertIsNone(profile.grading_scale)
        self.assertEqual(Profile.objects.filter(user=self.student).count(), 1)
