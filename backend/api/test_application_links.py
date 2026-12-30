from datetime import date
from importlib import import_module

from django.apps import apps as global_apps
from django.contrib.auth.models import User
from django.core.management import call_command
from django.db import connection
from django.test import TestCase
from django.utils.text import slugify
from rest_framework.test import APITestCase

from .management.commands.seed import DATA
from .models import Opportunity, Profile

RETIRED_SEED_SLUGS = {
    "alx-software-engineering-programme",
    "google-africa-developer-scholarship",
}

BAD_LINK_FRAGMENTS = (
    "linkedin.com/jobs",
    "unicheckgh.com",
    "gads.andela.com",
    "alcwithgoogle.gitbook.io",
    "mtn.com.gh/mtn-ghana-foundation",
    "amalitech.com/aws-restart",
    "gh.usembassy.gov/education-culture/fulbright-program",
    "worldlearning.org/project/",
    "erasmus-plus.ec.europa.eu/opportunities/opportunities-for-individuals",
    "kglfoundation.org/assets/doc/",
    "ingressive.org",
)


def seed_item(title):
    return next(item for item in DATA if item["title"] == title)


class SeedLinkDataTests(TestCase):
    def test_fulbright_deadline_repair_preserves_later_edits(self):
        item = seed_item("Fulbright Foreign Student Program Ghana")
        self.assertEqual(item["deadline"], date(2026, 6, 5))
        repair = import_module("api.migrations.0005_fulbright_deadline").correct_deadline
        listing = Opportunity.objects.create(
            slug=slugify(item["title"]), title=item["title"],
            application_url=item["application_url"], source_url=item["source_url"],
            deadline=date(2027, 5, 31),
        )
        editor = connection.schema_editor()
        repair(global_apps, editor)
        listing.refresh_from_db()
        self.assertEqual(listing.deadline, item["deadline"])
        listing.deadline = date(2028, 3, 1)
        listing.save()
        repair(global_apps, editor)
        listing.refresh_from_db()
        self.assertEqual(listing.deadline, date(2028, 3, 1))

    def test_seed_items_have_official_https_links_and_no_known_bad_destinations(self):
        for item in DATA:
            slug = slugify(item["title"])
            with self.subTest(slug=slug):
                app_url = item.get("application_url", "")
                source_url = item.get("source_url", "")
                for url in (app_url, source_url):
                    for fragment in BAD_LINK_FRAGMENTS:
                        self.assertNotIn(fragment, url)
                if slug in RETIRED_SEED_SLUGS:
                    self.assertFalse(item.get("is_active", True))
                    self.assertEqual(app_url, "")
                    self.assertEqual(source_url, "")
                else:
                    self.assertTrue(app_url.startswith("https://"), app_url)
                    self.assertTrue(source_url.startswith("https://"), source_url)

    def test_selected_seed_replacements_are_official_pages(self):
        checks = {
            "Mastercard Foundation Scholars Program": (
                "https://mastercardfdn.org/en/what-we-do/our-programs/mastercard-foundation-scholars-program/"
            ),
            "Commonwealth Shared Scholarships": (
                "https://cscuk.fcdo.gov.uk/scholarships/commonwealth-shared-scholarships-applications/"
            ),
            "Erasmus Mundus Joint Masters": (
                "https://erasmus-plus.ec.europa.eu/opportunities/individuals/students/erasmus-mundus-joint-masters"
            ),
            "MTN Bright Scholarship": "https://scholarships.mtn.com.gh/",
            "Fulbright Foreign Student Program Ghana": (
                "https://gh.usembassy.gov/fulbright-foreign-student-program-fulbright-fsp-2/"
            ),
            "Amazon Software Development Engineer Internship": (
                "https://atoz.amazon/en-us/jobs/career-programs/university/software-development-engineer"
            ),
            "PwC Ghana Graduate Recruitment": (
                "https://pwcgh-graduate.erecruit.co/candidateapp/?Source=PwC%20Corporate"
            ),
            "Microsoft Explore Internship": (
                "https://careers.microsoft.com/v2/global/en/exploremicrosoft"
            ),
        }
        for title, expected_url in checks.items():
            with self.subTest(title=title):
                item = seed_item(title)
                self.assertEqual(item["application_url"], expected_url)
                self.assertEqual(item["source_url"], expected_url)

        alu = seed_item("African Leadership University Masters Scholarship")
        self.assertEqual(
            alu["application_url"], "https://www.alueducation.com/financial-aid-at-alu/"
        )
        self.assertEqual(
            alu["source_url"],
            "https://www.alueducation.com/mastercard-foundation-scholars-program-at-alu/",
        )

        stanbic = seed_item("Stanbic Bank Graduate Trainee Programme")
        self.assertEqual(stanbic["kind"], "graduate")
        self.assertNotIn("linkedin", stanbic["tags"])
        self.assertEqual(
            stanbic["application_url"],
            "https://www.standardbank.com/sbg/standard-bank-group/careers/students-and-graduates/graduate-programmes",
        )

        mtn_graduate = seed_item("MTN Ghana Graduate Development Program")
        self.assertEqual(mtn_graduate["kind"], "graduate")
        self.assertNotIn("linkedin", mtn_graduate["tags"])
        self.assertEqual(mtn_graduate["application_url"], "https://mtn.com.gh/careers/")


class SeedCommandLinkTests(APITestCase):
    def test_seed_repairs_stale_rows_and_preserves_saved_opportunities(self):
        user = User.objects.create_user(
            username="seed@example.com", email="seed@example.com", password="Student12345!"
        )
        profile = Profile.objects.create(user=user)
        stale = Opportunity.objects.create(
            title="Stanbic Bank Graduate Trainee Programme",
            slug="stanbic-bank-graduate-trainee-programme",
            provider="Stanbic Bank Ghana",
            summary="Old stale record.",
            kind="linkedin",
            application_url="https://www.linkedin.com/jobs/",
            source_url="https://www.standardbank.com/gh/",
            tags=["linkedin", "graduate"],
        )
        retired = Opportunity.objects.create(
            title="Google Africa Developer Scholarship",
            slug="google-africa-developer-scholarship",
            provider="Google and partner organisations",
            summary="Old archived intake.",
            application_url="https://gads.andela.com/",
            source_url="https://gads.andela.com/",
        )
        profile.saved.add(stale, retired)

        call_command("seed", verbosity=0)

        stale.refresh_from_db()
        retired.refresh_from_db()
        self.assertEqual(
            stale.application_url,
            "https://www.standardbank.com/sbg/standard-bank-group/careers/students-and-graduates/graduate-programmes",
        )
        self.assertEqual(stale.source_url, stale.application_url)
        self.assertEqual(stale.kind, "graduate")
        self.assertNotIn("linkedin", stale.tags)
        self.assertTrue(retired.is_active is False)
        self.assertEqual(retired.application_url, "")
        self.assertEqual(retired.source_url, "")
        self.assertEqual(Opportunity.objects.count(), len(DATA))
        self.assertEqual(
            set(profile.saved.values_list("slug", flat=True)),
            {"stanbic-bank-graduate-trainee-programme", "google-africa-developer-scholarship"},
        )
        self.assertEqual(User.objects.filter(pk=user.pk).count(), 1)

    def test_public_api_hides_retired_listings_and_shows_repaired_links(self):
        call_command("seed", verbosity=0)

        retired_detail = self.client.get("/api/opportunities/google-africa-developer-scholarship/")
        self.assertEqual(retired_detail.status_code, 404)

        listing = self.client.get("/api/opportunities/stanbic-bank-graduate-trainee-programme/")
        self.assertEqual(listing.status_code, 200, listing.content)
        self.assertEqual(
            listing.json()["application_url"],
            "https://www.standardbank.com/sbg/standard-bank-group/careers/students-and-graduates/graduate-programmes",
        )

        response = self.client.get("/api/opportunities/")
        payload = response.json()
        slugs = {item["slug"] for item in payload["results"]}
        self.assertNotIn("google-africa-developer-scholarship", slugs)
        self.assertNotIn("alx-software-engineering-programme", slugs)
        self.assertIn("stanbic-bank-graduate-trainee-programme", slugs)
        self.assertNotIn("linkedin.com/jobs", response.content.decode())


class LinkFixMigrationTests(TestCase):
    def test_migration_fixes_seed_and_legacy_rows_and_preserves_saved_data(self):
        migration = import_module("api.migrations.0003_fix_application_links")
        user = User.objects.create_user(
            username="migrate@example.com", email="migrate@example.com", password="Student12345!"
        )
        profile = Profile.objects.create(user=user)

        mtn_bright = Opportunity.objects.create(
            title="MTN Bright Scholarship",
            slug="mtn-bright-scholarship",
            provider="MTN Ghana Foundation",
            summary="Stale seed record.",
            application_url="https://mtn.com.gh/mtn-ghana-foundation/",
            source_url="https://mtn.com.gh/mtn-ghana-foundation/",
            tags=["ghana"],
        )
        kgl = Opportunity.objects.create(
            title="KGL Foundation Scholarship",
            slug="kgl-foundation-scholarship",
            provider="KGL Foundation",
            summary="Legacy record.",
            application_url="https://kglfoundation.org/assets/doc/KGL-Foundation-Scholarship.html",
            source_url="https://unicheckgh.com/scholarships",
        )
        pwc = Opportunity.objects.create(
            title="PwC Ghana Graduate Recruitment",
            slug="pwc-ghana-graduate-recruitment",
            provider="PwC Ghana",
            summary="LinkedIn redirect record.",
            kind="graduate",
            application_url="https://www.linkedin.com/jobs/",
            source_url="https://www.pwc.com/gh/en/careers.html",
            description="Old description.",
            tags=["linkedin", "graduate", "consulting"],
        )
        alx = Opportunity.objects.create(
            title="ALX Software Engineering Programme",
            slug="alx-software-engineering-programme",
            provider="ALX Africa",
            summary="Retired seed programme.",
            application_url="https://www.alxafrica.com/",
            source_url="https://www.alxafrica.com/",
            featured=True,
            verified=True,
            is_active=True,
        )
        ingressive = Opportunity.objects.create(
            title="Ingressive for Good Scholarship",
            slug="ingressive-for-good-scholarship",
            provider="Ingressive for Good",
            summary="Dead legacy domain.",
            application_url="https://www.ingressive.org/scholarships",
            source_url="https://unicheckgh.com/scholarships",
        )
        custom = Opportunity.objects.create(
            title="Custom Listing",
            slug="custom-listing",
            provider="Custom Provider",
            summary="Unrelated listing.",
            application_url="https://example.com/apply",
            source_url="https://example.com/",
        )
        saved = [mtn_bright, kgl, pwc, alx, ingressive, custom]
        profile.saved.add(*saved)

        migration.fix_application_links(global_apps, None)
        migration.fix_application_links(global_apps, None)

        for opportunity in saved:
            opportunity.refresh_from_db()

        self.assertEqual(mtn_bright.application_url, "https://scholarships.mtn.com.gh/")
        self.assertEqual(mtn_bright.source_url, "https://scholarships.mtn.com.gh/")
        self.assertEqual(kgl.application_url, "https://kglfoundation.org/scholarship")
        self.assertEqual(kgl.source_url, "https://kglfoundation.org/scholarship")
        self.assertEqual(
            pwc.application_url,
            "https://pwcgh-graduate.erecruit.co/candidateapp/?Source=PwC%20Corporate",
        )
        self.assertEqual(pwc.source_url, pwc.application_url)
        self.assertEqual(pwc.tags, ["graduate", "consulting"])

        for retired in (alx, ingressive):
            self.assertFalse(retired.is_active)
            self.assertFalse(retired.verified)
            self.assertFalse(retired.featured)
            self.assertEqual(retired.application_url, "")
            self.assertEqual(retired.source_url, "")

        self.assertTrue(custom.is_active)
        self.assertEqual(custom.application_url, "https://example.com/apply")
        self.assertEqual(custom.source_url, "https://example.com/")
        self.assertEqual(
            set(profile.saved.values_list("slug", flat=True)),
            {o.slug for o in saved},
        )
        self.assertEqual(Profile.objects.filter(pk=profile.pk).count(), 1)
