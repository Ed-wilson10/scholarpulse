from django.db import migrations
from django.utils import timezone

# Official replacements verified on 2026-12-29 (HTTP 200 and relevant page content).
# Slugs are stable so the same migration repairs both seeded rows and older
# database rows that were created by previous seed versions.
LINK_UPDATES = {
    "mastercard-foundation-scholars-program": {
        "application_url": "https://mastercardfdn.org/en/what-we-do/our-programs/mastercard-foundation-scholars-program/",
        "source_url": "https://mastercardfdn.org/en/what-we-do/our-programs/mastercard-foundation-scholars-program/",
    },
    "commonwealth-shared-scholarships": {
        "application_url": "https://cscuk.fcdo.gov.uk/scholarships/commonwealth-shared-scholarships-applications/",
        "source_url": "https://cscuk.fcdo.gov.uk/scholarships/commonwealth-shared-scholarships-applications/",
    },
    "erasmus-mundus-joint-masters": {
        "application_url": "https://erasmus-plus.ec.europa.eu/opportunities/individuals/students/erasmus-mundus-joint-masters",
        "source_url": "https://erasmus-plus.ec.europa.eu/opportunities/individuals/students/erasmus-mundus-joint-masters",
    },
    "ghana-scholarships-secretariat-local-scholarship": {
        "application_url": "https://apply.scholarships.gov.gh/",
        "source_url": "https://scholarships.gov.gh/opportunities/local-tertiary-scholarship-applications-for-20262027-academic-year",
    },
    "gnpc-foundation-scholarship": {
        "application_url": "https://scholarship-foundation.gnpcghana.com/",
        "source_url": "https://foundation.gnpcghana.com/",
    },
    "mtn-bright-scholarship": {
        "application_url": "https://scholarships.mtn.com.gh/",
        "source_url": "https://scholarships.mtn.com.gh/",
    },
    "aws-restart-program-via-amalitech": {
        "application_url": "https://www.amalitech.com/training/ghana-training/aws-re-start-programme",
        "source_url": "https://www.amalitech.com/training/ghana-training/aws-re-start-programme",
    },
    "fulbright-foreign-student-program-ghana": {
        "application_url": "https://gh.usembassy.gov/fulbright-foreign-student-program-fulbright-fsp-2/",
        "source_url": "https://gh.usembassy.gov/fulbright-foreign-student-program-fulbright-fsp-2/",
    },
    "mandela-rhodes-scholarship": {
        "application_url": "https://www.mandelarhodes.org/scholarship/",
        "source_url": "https://www.mandelarhodes.org/scholarship/",
    },
    "global-ugrad-exchange-program": {
        "application_url": "https://www.worldlearning.org/program/global-undergraduate-exchange-program/",
        "source_url": "https://www.worldlearning.org/program/global-undergraduate-exchange-program/",
    },
    "erasmus-plus-international-credit-mobility": {
        "application_url": "https://erasmus-plus.ec.europa.eu/opportunities/individuals/students",
        "source_url": "https://erasmus-plus.ec.europa.eu/opportunities/individuals/students",
    },
    "stanbic-bank-graduate-trainee-programme": {
        "application_url": "https://www.standardbank.com/sbg/standard-bank-group/careers/students-and-graduates/graduate-programmes",
        "source_url": "https://www.standardbank.com/sbg/standard-bank-group/careers/students-and-graduates/graduate-programmes",
    },
    "mtn-ghana-graduate-development-program": {
        "application_url": "https://mtn.com.gh/careers/",
        "source_url": "https://mtn.com.gh/careers/",
    },
    "amazon-software-development-engineer-internship": {
        "application_url": "https://atoz.amazon/en-us/jobs/career-programs/university/software-development-engineer",
        "source_url": "https://atoz.amazon/en-us/jobs/career-programs/university/software-development-engineer",
    },
    "pwc-ghana-graduate-recruitment": {
        "application_url": "https://pwcgh-graduate.erecruit.co/candidateapp/?Source=PwC%20Corporate",
        "source_url": "https://pwcgh-graduate.erecruit.co/candidateapp/?Source=PwC%20Corporate",
    },
    "microsoft-explore-internship": {
        "application_url": "https://careers.microsoft.com/v2/global/en/exploremicrosoft",
        "source_url": "https://careers.microsoft.com/v2/global/en/exploremicrosoft",
    },
    "african-leadership-university-masters-scholarship": {
        "application_url": "https://www.alueducation.com/financial-aid-at-alu/",
        "source_url": "https://www.alueducation.com/mastercard-foundation-scholars-program-at-alu/",
    },
    "getfund-scholarship": {
        "application_url": "https://scholarships.getfund.gov.gh/",
        "source_url": "https://www.getfund.gov.gh/",
    },
    "tag-ghana-scholarship": {
        "application_url": "https://lancaster.edu.gh/study/scholarships",
        "source_url": "https://lancaster.edu.gh/study/scholarships",
    },
    "kgl-foundation-scholarship": {
        "application_url": "https://kglfoundation.org/scholarship",
        "source_url": "https://kglfoundation.org/scholarship",
    },
    "gold-fields-ghana-foundation-scholarship": {
        "application_url": "https://www.goldfields-ghana.com/programmes-and-projects.php?clickNum=1",
        "source_url": "https://www.goldfields-ghana.com/programmes-and-projects.php?clickNum=1",
    },
    "nadef-scholarship": {
        "application_url": "https://www.alleviate.org/nadef/programmes/nadef-community-scholarship-scheme",
        "source_url": "https://www.alleviate.org/nadef/programmes/nadef-community-scholarship-scheme",
    },
    "drive-to-inspire-africa-scholarship-for-girls": {
        "application_url": "https://drivetoinspireafrica.org/scholarships",
        "source_url": "https://drivetoinspireafrica.org/scholarships",
    },
    "educational-pathways-international-scholarship": {
        "application_url": "https://educationalpathwaysinternational.org/how-to-apply-and-the-selection-process",
        "source_url": "https://educationalpathwaysinternational.org/",
    },
    "fondazione-edu-scholarship": {
        "application_url": "https://www.ug.edu.gh/financialaid/external/fondazione-edu-scholarship",
        "source_url": "https://www.ug.edu.gh/financialaid/external/fondazione-edu-scholarship",
    },
    "university-of-ghana-level-100-sponsorship": {
        "application_url": "https://apply.ug.edu.gh/finaid",
        "source_url": "https://www.ug.edu.gh/financialaid/scholarships",
    },
    "kufuor-scholars-program": {
        "application_url": "https://www.kufuorscholarapplication.com/apply",
        "source_url": "https://www.kufuorscholarapplication.com/",
    },
    "otumfuo-osei-tutu-ii-foundation-scholarship": {
        "application_url": "https://otumfuofoundation.org.gh/scholarship",
        "source_url": "https://otumfuofoundation.org.gh/scholarship",
    },
    "joseph-and-elizabeth-quansah-foundation-scholarship": {
        "application_url": "https://jequansahfoundation.org/apply",
        "source_url": "https://jequansahfoundation.org/",
    },
}

# Listings whose programme/application destination no longer exists or has no
# verified official page. They are hidden from public endpoints and cleared of
# unsafe destinations, but kept in the database so saved records survive.
RETIRED_SLUGS = {
    "alx-software-engineering-programme",
    "google-africa-developer-scholarship",
    "cocobod-tertiary-education-scholarship",
    "chirano-sefwiman-community-scholarship",
    "caroline-excellence-award-scheme",
    "ingressive-for-good-scholarship",
}

LINKEDIN_SLUGS = (
    "stanbic-bank-graduate-trainee-programme",
    "mtn-ghana-graduate-development-program",
    "amazon-software-development-engineer-internship",
    "pwc-ghana-graduate-recruitment",
    "microsoft-explore-internship",
)
GRADUATE_KIND_SLUGS = {
    "stanbic-bank-graduate-trainee-programme",
    "mtn-ghana-graduate-development-program",
}
AMAZON_SLUG = "amazon-software-development-engineer-internship"
OLD_AMAZON_SENTENCE = "Roles are posted on LinkedIn and the Amazon careers site."
NEW_AMAZON_SENTENCE = "Roles are posted on the Amazon careers site."


def fix_application_links(apps, schema_editor):
    Opportunity = apps.get_model("api", "Opportunity")
    db_alias = schema_editor.connection.alias if schema_editor is not None else "default"
    manager = Opportunity.objects.using(db_alias)
    now = timezone.now()

    for slug, urls in LINK_UPDATES.items():
        manager.filter(slug=slug).update(**urls, updated_at=now)

    manager.filter(slug__in=RETIRED_SLUGS).update(
        application_url="",
        source_url="",
        is_active=False,
        verified=False,
        featured=False,
        updated_at=now,
    )

    for slug in LINKEDIN_SLUGS:
        opportunity = manager.filter(slug=slug).first()
        if opportunity is None:
            continue
        updates = {
            "tags": [tag for tag in (opportunity.tags or []) if tag != "linkedin"],
            "updated_at": now,
        }
        if slug in GRADUATE_KIND_SLUGS:
            updates["kind"] = "graduate"
        if slug == AMAZON_SLUG and OLD_AMAZON_SENTENCE in (opportunity.description or ""):
            updates["description"] = opportunity.description.replace(
                OLD_AMAZON_SENTENCE, NEW_AMAZON_SENTENCE
            )
        manager.filter(pk=opportunity.pk).update(**updates)


class Migration(migrations.Migration):

    dependencies = [
        ("api", "0002_extend_student_profiles"),
    ]

    operations = [
        migrations.RunPython(fix_application_links, migrations.RunPython.noop),
    ]
