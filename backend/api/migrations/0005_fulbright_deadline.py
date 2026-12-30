"""Correct only the audited Fulbright Ghana seed intake (SCRUM-18)."""

from datetime import date

from django.db import migrations


def correct_deadline(apps, schema_editor):
    url = "https://gh.usembassy.gov/fulbright-foreign-student-program-fulbright-fsp-2/"
    opportunity = apps.get_model("api", "Opportunity")
    opportunity.objects.using(schema_editor.connection.alias).filter(
        slug="fulbright-foreign-student-program-ghana",
        application_url=url,
        source_url=url,
        deadline=date(2027, 5, 31),
    ).update(deadline=date(2026, 6, 5))


class Migration(migrations.Migration):
    dependencies = [("api", "0004_googleaccount")]
    operations = [migrations.RunPython(correct_deadline, migrations.RunPython.noop)]
