# Opportunity Links Audit

**Audit date:** 2026-12-29<br>
**Retest date:** 2026-12-29 (desktop and mobile retest after SCRUM-14 merged to `main` at `e713693`)<br>
**Scope:** Every scholarship/opportunity URL stored in tracked repository sources — seed data (`backend/api/management/commands/seed.py`) and the link-repair data migration (`backend/api/migrations/0003_fix_application_links.py`). See the appendices for legacy URLs found in local/test data and for non-opportunity URLs (images, API/docs/config) that were excluded.

**Method:** Each URL was requested with `curl -L` (redirects followed, desktop Chrome User-Agent, 25 s timeout) and re-verified with Node `fetch` / `curl.exe -L` (desktop Chrome User-Agent, 25 s timeout) during the SCRUM-18 retest on 2026-12-29. “Redirect” means the final response was HTTP 200 after one or more hops; the destination is listed in the Details column. No application code or links were changed.

## Summary

| Status | Link occurrences | Unique URLs |
|---|---:|---:|
| HTTP 200 | 76 | 27 |
| Redirect | 15 | 9 |
| HTTP 403 | 2 | 1 |
| Timeout | 1 | 1 |
| **Total** | **94** | **38** |

- **94** non-empty opportunity link fields (36 in seed, 58 in migration) covering **38** unique URLs.
- **4** seed fields are empty (`ALX Software Engineering Programme` and `Google Africa Developer Scholarship`, application + source) — both listings are retired/inactive. See “Listings with no URL / retired”.
- DAAD EPOS returns `HTTP 403` to automated requests, consistently across retries (likely bot protection, so not confirmed dead).
- 9 unique current URLs redirect to canonical or login/job-board destinations (see Details). Notably, KGL Foundation redirects to a login portal; the Je Quansah URLs redirect to `www` and resolve to the official JEQ pages (HTTP 200).
- `https://apply.scholarships.gov.gh/` returned HTTP 200 but is a login page (`Login | SCHOLSEC Application Portal`), not a public listing page.
- The GETFund source URL (`https://www.getfund.gov.gh/`) timed out on the 2026-12-29 retest; the companion application URL `https://scholarships.getfund.gov.gh/` returned HTTP 200.

## Flagged findings (retest 2026-12-29)

- **Expired / closed intake stated on the official destination page** (link resolves, but the provider currently says applications are closed):
  - **Commonwealth Shared Scholarships** — `https://cscuk.fcdo.gov.uk/scholarships/commonwealth-shared-scholarships-applications/`: applications for the 2027/28 academic year are now closed (closing date was 16:00 GMT on Thursday 10 December 2026).
  - **Fulbright Foreign Student Program Ghana** — `https://gh.usembassy.gov/fulbright-foreign-student-program-fulbright-fsp-2/`: listed 2027-2028 application deadline was Friday, 5 June 2026, which has passed.
  - **Kufuor Scholars Program** — `https://www.kufuorscholarapplication.com/apply` and `https://www.kufuorscholarapplication.com/`: “Applications for the 11th Class are currently closed” / “APPLICATIONS CLOSED”.
  - **Otumfuo Osei Tutu II Foundation Scholarship** — `https://otumfuofoundation.org.gh/scholarship`: “Scholarship applications are currently closed. We are not accepting scholarship applications at the moment.”
  - **Joseph and Elizabeth Quansah Foundation Scholarship** — `https://jequansahfoundation.org/apply`: “2026 Applications Are Closed” / “APPLICATION IS CLOSED”. The page `<title>` is `Donate | JEQ Foundation` (template title mismatch), but the body is the scholarship application page.
  - **Official replacement:** none identified beyond these current official programme pages. These are link destinations that still resolve; whether to mark the listings closed or add intake status is a product/data decision for SCRUM-14. No links were changed in SCRUM-18.
- **Login portal required:** KGL Foundation Scholarship redirects (3 hops) to `https://kglfoundation.org/scholarship/public/login`; the Ghana Scholarships Secretariat application URL is the official SCHOLSEC login portal (`https://apply.scholarships.gov.gh/`).
- **Generic job-board landing:** PwC Ghana Graduate Recruitment redirects to `https://pwcgh-graduate.erecruit.co/candidateapp/jobs/browse`; on retest each displayed graduate category showed `(0)` openings. It is the official PwC graduate recruitment portal, but not a specific programme page.
- **Unverifiable automated response:** DAAD EPOS returns HTTP 403 to automated clients (left unchanged in SCRUM-14; not confirmed dead). GETFund source `https://www.getfund.gov.gh/` timed out on retest (connection timeout after 15 s, retried; earlier audit returned HTTP 200; not confirmed dead).
- **Retired / hidden listings (SCRUM-14):** six listings had no valid current official destination and were retired/hidden with URLs cleared by migration 0003: ALX Software Engineering Programme, Google Africa Developer Scholarship, COCOBOD Tertiary Education Scholarship, Chirano Sefwiman Community Scholarship, Caroline Excellence Award Scheme, Ingressive for Good Scholarship. See “Listings with no URL / retired”.

## Current Links

| # | Scholarship / Opportunity | File & line | Field | Current URL | Status | Details |
|---:|---|---|---|---|---|---|
| 1 | Mastercard Foundation Scholars Program | `backend/api/management/commands/seed.py:37` | `application_url` | `https://mastercardfdn.org/en/what-we-do/our-programs/mastercard-foundation-scholars-program/` | HTTP 200 |  |
| 2 | Mastercard Foundation Scholars Program | `backend/api/management/commands/seed.py:38` | `source_url` | `https://mastercardfdn.org/en/what-we-do/our-programs/mastercard-foundation-scholars-program/` | HTTP 200 |  |
| 3 | Commonwealth Shared Scholarships | `backend/api/management/commands/seed.py:59` | `application_url` | `https://cscuk.fcdo.gov.uk/scholarships/commonwealth-shared-scholarships-applications/` | HTTP 200 | Official page states applications for 2027/28 are now closed (closing date 16:00 GMT, 10 Dec 2026) — expired intake flagged. |
| 4 | Commonwealth Shared Scholarships | `backend/api/management/commands/seed.py:60` | `source_url` | `https://cscuk.fcdo.gov.uk/scholarships/commonwealth-shared-scholarships-applications/` | HTTP 200 | Official page states applications for 2027/28 are now closed (closing date 16:00 GMT, 10 Dec 2026) — expired intake flagged. |
| 5 | DAAD EPOS Development Related Postgraduate Courses | `backend/api/management/commands/seed.py:81` | `application_url` | `https://www.daad.de/en/studying-in-germany/scholarships/development-related-postgraduate-courses/` | HTTP 403 | Access denied to automated request (retried twice; likely bot protection, so not confirmed dead). |
| 6 | DAAD EPOS Development Related Postgraduate Courses | `backend/api/management/commands/seed.py:82` | `source_url` | `https://www.daad.de/en/studying-in-germany/scholarships/development-related-postgraduate-courses/` | HTTP 403 | Access denied to automated request (retried twice; likely bot protection, so not confirmed dead). |
| 7 | Erasmus Mundus Joint Masters | `backend/api/management/commands/seed.py:103` | `application_url` | `https://erasmus-plus.ec.europa.eu/opportunities/individuals/students/erasmus-mundus-joint-masters` | HTTP 200 |  |
| 8 | Erasmus Mundus Joint Masters | `backend/api/management/commands/seed.py:104` | `source_url` | `https://erasmus-plus.ec.europa.eu/opportunities/individuals/students/erasmus-mundus-joint-masters` | HTTP 200 |  |
| 9 | Ghana Scholarships Secretariat Local Scholarship | `backend/api/management/commands/seed.py:125` | `application_url` | `https://apply.scholarships.gov.gh/` | HTTP 200 |  |
| 10 | Ghana Scholarships Secretariat Local Scholarship | `backend/api/management/commands/seed.py:126` | `source_url` | `https://scholarships.gov.gh/opportunities/local-tertiary-scholarship-applications-for-20262027-academic-year` | HTTP 200 |  |
| 11 | GNPC Foundation Scholarship | `backend/api/management/commands/seed.py:147` | `application_url` | `https://scholarship-foundation.gnpcghana.com/` | HTTP 200 |  |
| 12 | GNPC Foundation Scholarship | `backend/api/management/commands/seed.py:148` | `source_url` | `https://foundation.gnpcghana.com/` | HTTP 200 |  |
| 13 | MTN Bright Scholarship | `backend/api/management/commands/seed.py:169` | `application_url` | `https://scholarships.mtn.com.gh/` | HTTP 200 |  |
| 14 | MTN Bright Scholarship | `backend/api/management/commands/seed.py:170` | `source_url` | `https://scholarships.mtn.com.gh/` | HTTP 200 |  |
| 15 | AWS re/Start Program via AmaliTech | `backend/api/management/commands/seed.py:191` | `application_url` | `https://www.amalitech.com/training/ghana-training/aws-re-start-programme` | HTTP 200 |  |
| 16 | AWS re/Start Program via AmaliTech | `backend/api/management/commands/seed.py:192` | `source_url` | `https://www.amalitech.com/training/ghana-training/aws-re-start-programme` | HTTP 200 |  |
| 17 | Fulbright Foreign Student Program Ghana | `backend/api/management/commands/seed.py:259` | `application_url` | `https://gh.usembassy.gov/fulbright-foreign-student-program-fulbright-fsp-2/` | HTTP 200 | Official page lists 2027-2028 application deadline Friday, 5 June 2026 (deadline passed) — expired intake flagged. |
| 18 | Fulbright Foreign Student Program Ghana | `backend/api/management/commands/seed.py:260` | `source_url` | `https://gh.usembassy.gov/fulbright-foreign-student-program-fulbright-fsp-2/` | HTTP 200 | Official page lists 2027-2028 application deadline Friday, 5 June 2026 (deadline passed) — expired intake flagged. |
| 19 | Mandela Rhodes Scholarship | `backend/api/management/commands/seed.py:281` | `application_url` | `https://www.mandelarhodes.org/scholarship/` | HTTP 200 |  |
| 20 | Mandela Rhodes Scholarship | `backend/api/management/commands/seed.py:282` | `source_url` | `https://www.mandelarhodes.org/scholarship/` | HTTP 200 |  |
| 21 | Global UGRAD Exchange Program | `backend/api/management/commands/seed.py:303` | `application_url` | `https://www.worldlearning.org/program/global-undergraduate-exchange-program/` | HTTP 200 |  |
| 22 | Global UGRAD Exchange Program | `backend/api/management/commands/seed.py:304` | `source_url` | `https://www.worldlearning.org/program/global-undergraduate-exchange-program/` | HTTP 200 |  |
| 23 | Erasmus Plus International Credit Mobility | `backend/api/management/commands/seed.py:325` | `application_url` | `https://erasmus-plus.ec.europa.eu/opportunities/individuals/students` | HTTP 200 |  |
| 24 | Erasmus Plus International Credit Mobility | `backend/api/management/commands/seed.py:326` | `source_url` | `https://erasmus-plus.ec.europa.eu/opportunities/individuals/students` | HTTP 200 |  |
| 25 | Stanbic Bank Graduate Trainee Programme | `backend/api/management/commands/seed.py:347` | `application_url` | `https://www.standardbank.com/sbg/standard-bank-group/careers/students-and-graduates/graduate-programmes` | HTTP 200 |  |
| 26 | Stanbic Bank Graduate Trainee Programme | `backend/api/management/commands/seed.py:348` | `source_url` | `https://www.standardbank.com/sbg/standard-bank-group/careers/students-and-graduates/graduate-programmes` | HTTP 200 |  |
| 27 | MTN Ghana Graduate Development Program | `backend/api/management/commands/seed.py:369` | `application_url` | `https://mtn.com.gh/careers/` | HTTP 200 |  |
| 28 | MTN Ghana Graduate Development Program | `backend/api/management/commands/seed.py:370` | `source_url` | `https://mtn.com.gh/careers/` | HTTP 200 |  |
| 29 | Amazon Software Development Engineer Internship | `backend/api/management/commands/seed.py:391` | `application_url` | `https://atoz.amazon/en-us/jobs/career-programs/university/software-development-engineer` | HTTP 200 |  |
| 30 | Amazon Software Development Engineer Internship | `backend/api/management/commands/seed.py:392` | `source_url` | `https://atoz.amazon/en-us/jobs/career-programs/university/software-development-engineer` | HTTP 200 |  |
| 31 | PwC Ghana Graduate Recruitment | `backend/api/management/commands/seed.py:413` | `application_url` | `https://pwcgh-graduate.erecruit.co/candidateapp/?Source=PwC%20Corporate` | Redirect | 1 hop(s) → https://pwcgh-graduate.erecruit.co/candidateapp/jobs/browse (official PwC graduate job-search listing; all displayed categories showed (0) openings on retest — generic landing flagged) |
| 32 | PwC Ghana Graduate Recruitment | `backend/api/management/commands/seed.py:414` | `source_url` | `https://pwcgh-graduate.erecruit.co/candidateapp/?Source=PwC%20Corporate` | Redirect | 1 hop(s) → https://pwcgh-graduate.erecruit.co/candidateapp/jobs/browse (official PwC graduate job-search listing; all displayed categories showed (0) openings on retest — generic landing flagged) |
| 33 | Microsoft Explore Internship | `backend/api/management/commands/seed.py:435` | `application_url` | `https://careers.microsoft.com/v2/global/en/exploremicrosoft` | HTTP 200 |  |
| 34 | Microsoft Explore Internship | `backend/api/management/commands/seed.py:436` | `source_url` | `https://careers.microsoft.com/v2/global/en/exploremicrosoft` | HTTP 200 |  |
| 35 | African Leadership University Masters Scholarship | `backend/api/management/commands/seed.py:457` | `application_url` | `https://www.alueducation.com/financial-aid-at-alu/` | HTTP 200 |  |
| 36 | African Leadership University Masters Scholarship | `backend/api/management/commands/seed.py:458` | `source_url` | `https://www.alueducation.com/mastercard-foundation-scholars-program-at-alu/` | HTTP 200 |  |
| 37 | Mastercard Foundation Scholars Program | `backend/api/migrations/0003_fix_application_links.py:9` | `application_url` | `https://mastercardfdn.org/en/what-we-do/our-programs/mastercard-foundation-scholars-program/` | HTTP 200 |  |
| 38 | Mastercard Foundation Scholars Program | `backend/api/migrations/0003_fix_application_links.py:10` | `source_url` | `https://mastercardfdn.org/en/what-we-do/our-programs/mastercard-foundation-scholars-program/` | HTTP 200 |  |
| 39 | Commonwealth Shared Scholarships | `backend/api/migrations/0003_fix_application_links.py:13` | `application_url` | `https://cscuk.fcdo.gov.uk/scholarships/commonwealth-shared-scholarships-applications/` | HTTP 200 | Official page states applications for 2027/28 are now closed (closing date 16:00 GMT, 10 Dec 2026) — expired intake flagged. |
| 40 | Commonwealth Shared Scholarships | `backend/api/migrations/0003_fix_application_links.py:14` | `source_url` | `https://cscuk.fcdo.gov.uk/scholarships/commonwealth-shared-scholarships-applications/` | HTTP 200 | Official page states applications for 2027/28 are now closed (closing date 16:00 GMT, 10 Dec 2026) — expired intake flagged. |
| 41 | Erasmus Mundus Joint Masters | `backend/api/migrations/0003_fix_application_links.py:17` | `application_url` | `https://erasmus-plus.ec.europa.eu/opportunities/individuals/students/erasmus-mundus-joint-masters` | HTTP 200 |  |
| 42 | Erasmus Mundus Joint Masters | `backend/api/migrations/0003_fix_application_links.py:18` | `source_url` | `https://erasmus-plus.ec.europa.eu/opportunities/individuals/students/erasmus-mundus-joint-masters` | HTTP 200 |  |
| 43 | Ghana Scholarships Secretariat Local Scholarship | `backend/api/migrations/0003_fix_application_links.py:21` | `application_url` | `https://apply.scholarships.gov.gh/` | HTTP 200 |  |
| 44 | Ghana Scholarships Secretariat Local Scholarship | `backend/api/migrations/0003_fix_application_links.py:22` | `source_url` | `https://scholarships.gov.gh/opportunities/local-tertiary-scholarship-applications-for-20262027-academic-year` | HTTP 200 |  |
| 45 | GNPC Foundation Scholarship | `backend/api/migrations/0003_fix_application_links.py:25` | `application_url` | `https://scholarship-foundation.gnpcghana.com/` | HTTP 200 |  |
| 46 | GNPC Foundation Scholarship | `backend/api/migrations/0003_fix_application_links.py:26` | `source_url` | `https://foundation.gnpcghana.com/` | HTTP 200 |  |
| 47 | MTN Bright Scholarship | `backend/api/migrations/0003_fix_application_links.py:29` | `application_url` | `https://scholarships.mtn.com.gh/` | HTTP 200 |  |
| 48 | MTN Bright Scholarship | `backend/api/migrations/0003_fix_application_links.py:30` | `source_url` | `https://scholarships.mtn.com.gh/` | HTTP 200 |  |
| 49 | AWS re/Start Program via AmaliTech | `backend/api/migrations/0003_fix_application_links.py:33` | `application_url` | `https://www.amalitech.com/training/ghana-training/aws-re-start-programme` | HTTP 200 |  |
| 50 | AWS re/Start Program via AmaliTech | `backend/api/migrations/0003_fix_application_links.py:34` | `source_url` | `https://www.amalitech.com/training/ghana-training/aws-re-start-programme` | HTTP 200 |  |
| 51 | Fulbright Foreign Student Program Ghana | `backend/api/migrations/0003_fix_application_links.py:37` | `application_url` | `https://gh.usembassy.gov/fulbright-foreign-student-program-fulbright-fsp-2/` | HTTP 200 | Official page lists 2027-2028 application deadline Friday, 5 June 2026 (deadline passed) — expired intake flagged. |
| 52 | Fulbright Foreign Student Program Ghana | `backend/api/migrations/0003_fix_application_links.py:38` | `source_url` | `https://gh.usembassy.gov/fulbright-foreign-student-program-fulbright-fsp-2/` | HTTP 200 | Official page lists 2027-2028 application deadline Friday, 5 June 2026 (deadline passed) — expired intake flagged. |
| 53 | Mandela Rhodes Scholarship | `backend/api/migrations/0003_fix_application_links.py:41` | `application_url` | `https://www.mandelarhodes.org/scholarship/` | HTTP 200 |  |
| 54 | Mandela Rhodes Scholarship | `backend/api/migrations/0003_fix_application_links.py:42` | `source_url` | `https://www.mandelarhodes.org/scholarship/` | HTTP 200 |  |
| 55 | Global UGRAD Exchange Program | `backend/api/migrations/0003_fix_application_links.py:45` | `application_url` | `https://www.worldlearning.org/program/global-undergraduate-exchange-program/` | HTTP 200 |  |
| 56 | Global UGRAD Exchange Program | `backend/api/migrations/0003_fix_application_links.py:46` | `source_url` | `https://www.worldlearning.org/program/global-undergraduate-exchange-program/` | HTTP 200 |  |
| 57 | Erasmus Plus International Credit Mobility | `backend/api/migrations/0003_fix_application_links.py:49` | `application_url` | `https://erasmus-plus.ec.europa.eu/opportunities/individuals/students` | HTTP 200 |  |
| 58 | Erasmus Plus International Credit Mobility | `backend/api/migrations/0003_fix_application_links.py:50` | `source_url` | `https://erasmus-plus.ec.europa.eu/opportunities/individuals/students` | HTTP 200 |  |
| 59 | Stanbic Bank Graduate Trainee Programme | `backend/api/migrations/0003_fix_application_links.py:53` | `application_url` | `https://www.standardbank.com/sbg/standard-bank-group/careers/students-and-graduates/graduate-programmes` | HTTP 200 |  |
| 60 | Stanbic Bank Graduate Trainee Programme | `backend/api/migrations/0003_fix_application_links.py:54` | `source_url` | `https://www.standardbank.com/sbg/standard-bank-group/careers/students-and-graduates/graduate-programmes` | HTTP 200 |  |
| 61 | MTN Ghana Graduate Development Program | `backend/api/migrations/0003_fix_application_links.py:57` | `application_url` | `https://mtn.com.gh/careers/` | HTTP 200 |  |
| 62 | MTN Ghana Graduate Development Program | `backend/api/migrations/0003_fix_application_links.py:58` | `source_url` | `https://mtn.com.gh/careers/` | HTTP 200 |  |
| 63 | Amazon Software Development Engineer Internship | `backend/api/migrations/0003_fix_application_links.py:61` | `application_url` | `https://atoz.amazon/en-us/jobs/career-programs/university/software-development-engineer` | HTTP 200 |  |
| 64 | Amazon Software Development Engineer Internship | `backend/api/migrations/0003_fix_application_links.py:62` | `source_url` | `https://atoz.amazon/en-us/jobs/career-programs/university/software-development-engineer` | HTTP 200 |  |
| 65 | PwC Ghana Graduate Recruitment | `backend/api/migrations/0003_fix_application_links.py:65` | `application_url` | `https://pwcgh-graduate.erecruit.co/candidateapp/?Source=PwC%20Corporate` | Redirect | 1 hop(s) → https://pwcgh-graduate.erecruit.co/candidateapp/jobs/browse (official PwC graduate job-search listing; all displayed categories showed (0) openings on retest — generic landing flagged) |
| 66 | PwC Ghana Graduate Recruitment | `backend/api/migrations/0003_fix_application_links.py:66` | `source_url` | `https://pwcgh-graduate.erecruit.co/candidateapp/?Source=PwC%20Corporate` | Redirect | 1 hop(s) → https://pwcgh-graduate.erecruit.co/candidateapp/jobs/browse (official PwC graduate job-search listing; all displayed categories showed (0) openings on retest — generic landing flagged) |
| 67 | Microsoft Explore Internship | `backend/api/migrations/0003_fix_application_links.py:69` | `application_url` | `https://careers.microsoft.com/v2/global/en/exploremicrosoft` | HTTP 200 |  |
| 68 | Microsoft Explore Internship | `backend/api/migrations/0003_fix_application_links.py:70` | `source_url` | `https://careers.microsoft.com/v2/global/en/exploremicrosoft` | HTTP 200 |  |
| 69 | African Leadership University Masters Scholarship | `backend/api/migrations/0003_fix_application_links.py:73` | `application_url` | `https://www.alueducation.com/financial-aid-at-alu/` | HTTP 200 |  |
| 70 | African Leadership University Masters Scholarship | `backend/api/migrations/0003_fix_application_links.py:74` | `source_url` | `https://www.alueducation.com/mastercard-foundation-scholars-program-at-alu/` | HTTP 200 |  |
| 71 | GETFund Scholarship (slug: getfund-scholarship) | `backend/api/migrations/0003_fix_application_links.py:77` | `application_url` | `https://scholarships.getfund.gov.gh/` | HTTP 200 |  |
| 72 | GETFund Scholarship (slug: getfund-scholarship) | `backend/api/migrations/0003_fix_application_links.py:78` | `source_url` | `https://www.getfund.gov.gh/` | Timeout | Connection timed out on 2026-12-29 retest (15 s connect, retried; earlier audit returned HTTP 200). Not confirmed dead; companion application URL returned HTTP 200. |
| 73 | TAG Ghana Scholarship (slug: tag-ghana-scholarship) | `backend/api/migrations/0003_fix_application_links.py:81` | `application_url` | `https://lancaster.edu.gh/study/scholarships` | Redirect | 1 hop(s) → https://lancaster.edu.gh/study/scholarships-and-bursaries/ (canonical scholarships and bursaries page) |
| 74 | TAG Ghana Scholarship (slug: tag-ghana-scholarship) | `backend/api/migrations/0003_fix_application_links.py:82` | `source_url` | `https://lancaster.edu.gh/study/scholarships` | Redirect | 1 hop(s) → https://lancaster.edu.gh/study/scholarships-and-bursaries/ (canonical scholarships and bursaries page) |
| 75 | KGL Foundation Scholarship (slug: kgl-foundation-scholarship) | `backend/api/migrations/0003_fix_application_links.py:85` | `application_url` | `https://kglfoundation.org/scholarship` | Redirect | 3 hop(s) → https://kglfoundation.org/scholarship/public/login (login portal required) |
| 76 | KGL Foundation Scholarship (slug: kgl-foundation-scholarship) | `backend/api/migrations/0003_fix_application_links.py:86` | `source_url` | `https://kglfoundation.org/scholarship` | Redirect | 3 hop(s) → https://kglfoundation.org/scholarship/public/login (login portal required) |
| 77 | Gold Fields Ghana Foundation Scholarship (slug: gold-fields-ghana-foundation-scholarship) | `backend/api/migrations/0003_fix_application_links.py:89` | `application_url` | `https://www.goldfields-ghana.com/programmes-and-projects.php?clickNum=1` | HTTP 200 |  |
| 78 | Gold Fields Ghana Foundation Scholarship (slug: gold-fields-ghana-foundation-scholarship) | `backend/api/migrations/0003_fix_application_links.py:90` | `source_url` | `https://www.goldfields-ghana.com/programmes-and-projects.php?clickNum=1` | HTTP 200 |  |
| 79 | NADEF Scholarship (slug: nadef-scholarship) | `backend/api/migrations/0003_fix_application_links.py:93` | `application_url` | `https://www.alleviate.org/nadef/programmes/nadef-community-scholarship-scheme` | HTTP 200 |  |
| 80 | NADEF Scholarship (slug: nadef-scholarship) | `backend/api/migrations/0003_fix_application_links.py:94` | `source_url` | `https://www.alleviate.org/nadef/programmes/nadef-community-scholarship-scheme` | HTTP 200 |  |
| 81 | Drive to Inspire Africa Scholarship for Girls (slug: drive-to-inspire-africa-scholarship-for-girls) | `backend/api/migrations/0003_fix_application_links.py:97` | `application_url` | `https://drivetoinspireafrica.org/scholarships` | Redirect | 1 hop(s) → https://drivetoinspireafrica.org/scholarships/ (trailing-slash canonical) |
| 82 | Drive to Inspire Africa Scholarship for Girls (slug: drive-to-inspire-africa-scholarship-for-girls) | `backend/api/migrations/0003_fix_application_links.py:98` | `source_url` | `https://drivetoinspireafrica.org/scholarships` | Redirect | 1 hop(s) → https://drivetoinspireafrica.org/scholarships/ (trailing-slash canonical) |
| 83 | Educational Pathways International Scholarship (slug: educational-pathways-international-scholarship) | `backend/api/migrations/0003_fix_application_links.py:101` | `application_url` | `https://educationalpathwaysinternational.org/how-to-apply-and-the-selection-process` | Redirect | 1 hop(s) → https://www.educationalpathwaysinternational.org/how-to-apply-and-the-selection-process/ (canonical www + trailing slash) |
| 84 | Educational Pathways International Scholarship (slug: educational-pathways-international-scholarship) | `backend/api/migrations/0003_fix_application_links.py:102` | `source_url` | `https://educationalpathwaysinternational.org/` | Redirect | 1 hop(s) → https://www.educationalpathwaysinternational.org/ (canonical www + trailing slash) |
| 85 | Fondazione Edu Scholarship (slug: fondazione-edu-scholarship) | `backend/api/migrations/0003_fix_application_links.py:105` | `application_url` | `https://www.ug.edu.gh/financialaid/external/fondazione-edu-scholarship` | HTTP 200 |  |
| 86 | Fondazione Edu Scholarship (slug: fondazione-edu-scholarship) | `backend/api/migrations/0003_fix_application_links.py:106` | `source_url` | `https://www.ug.edu.gh/financialaid/external/fondazione-edu-scholarship` | HTTP 200 |  |
| 87 | University of Ghana Level 100 Sponsorship (slug: university-of-ghana-level-100-sponsorship) | `backend/api/migrations/0003_fix_application_links.py:109` | `application_url` | `https://apply.ug.edu.gh/finaid` | Redirect | 1 hop(s) → https://apply.ug.edu.gh/finaid/ (trailing-slash canonical) |
| 88 | University of Ghana Level 100 Sponsorship (slug: university-of-ghana-level-100-sponsorship) | `backend/api/migrations/0003_fix_application_links.py:110` | `source_url` | `https://www.ug.edu.gh/financialaid/scholarships` | HTTP 200 |  |
| 89 | Kufuor Scholars Program (slug: kufuor-scholars-program) | `backend/api/migrations/0003_fix_application_links.py:113` | `application_url` | `https://www.kufuorscholarapplication.com/apply` | HTTP 200 | Official page states “Applications for the 11th Class are currently closed.” — expired/closed intake flagged. |
| 90 | Kufuor Scholars Program (slug: kufuor-scholars-program) | `backend/api/migrations/0003_fix_application_links.py:114` | `source_url` | `https://www.kufuorscholarapplication.com/` | HTTP 200 | Official page shows “11TH CLASS · APPLICATIONS CLOSED” — expired/closed intake flagged. |
| 91 | Otumfuo Osei Tutu II Foundation Scholarship (slug: otumfuo-osei-tutu-ii-foundation-scholarship) | `backend/api/migrations/0003_fix_application_links.py:117` | `application_url` | `https://otumfuofoundation.org.gh/scholarship` | HTTP 200 | Official page states “Scholarship applications are currently closed. We are not accepting scholarship applications at the moment.” — closed intake flagged. |
| 92 | Otumfuo Osei Tutu II Foundation Scholarship (slug: otumfuo-osei-tutu-ii-foundation-scholarship) | `backend/api/migrations/0003_fix_application_links.py:118` | `source_url` | `https://otumfuofoundation.org.gh/scholarship` | HTTP 200 | Official page states “Scholarship applications are currently closed. We are not accepting scholarship applications at the moment.” — closed intake flagged. |
| 93 | Joseph and Elizabeth Quansah Foundation Scholarship (slug: joseph-and-elizabeth-quansah-foundation-scholarship) | `backend/api/migrations/0003_fix_application_links.py:121` | `application_url` | `https://jequansahfoundation.org/apply` | Redirect | 1 hop(s) → https://www.jequansahfoundation.org/apply (HTTP 200; page title “Donate &#124; JEQ Foundation” but body is the scholarship application page; states “2026 Applications Are Closed” — expired intake flagged) |
| 94 | Joseph and Elizabeth Quansah Foundation Scholarship (slug: joseph-and-elizabeth-quansah-foundation-scholarship) | `backend/api/migrations/0003_fix_application_links.py:122` | `source_url` | `https://jequansahfoundation.org/` | Redirect | 1 hop(s) → https://www.jequansahfoundation.org/ (HTTP 200; official JEQ Foundation homepage) |

## Listings with no URL / retired

These listings have no current URL to test. They are recorded here as `Placeholder/outdated` entries so the audit covers every listing definition.

| Scholarship / Opportunity | File & line | Field | URL value | Status | Notes |
|---|---|---|---|---|---|
| ALX Software Engineering Programme | `backend/api/management/commands/seed.py:213` | `application_url` | *(empty)* | Placeholder/outdated | Listing is inactive (`is_active: False`, line 219); no verified official URL. |
| ALX Software Engineering Programme | `backend/api/management/commands/seed.py:214` | `source_url` | *(empty)* | Placeholder/outdated | Listing is inactive (`is_active: False`, line 219); no verified official URL. |
| Google Africa Developer Scholarship | `backend/api/management/commands/seed.py:236` | `application_url` | *(empty)* | Placeholder/outdated | Listing is inactive (`is_active: False`, line 242); no verified official URL. |
| Google Africa Developer Scholarship | `backend/api/management/commands/seed.py:237` | `source_url` | *(empty)* | Placeholder/outdated | Listing is inactive (`is_active: False`, line 242); no verified official URL. |
| Google Africa Developer Scholarship (slug `google-africa-developer-scholarship`) | `backend/api/migrations/0003_fix_application_links.py:131` | `RETIRED_SLUGS` | *(cleared by migration)* | Placeholder/outdated | Migration clears both URLs and sets `is_active=False`. |
| ALX Software Engineering Programme (slug `alx-software-engineering-programme`) | `backend/api/migrations/0003_fix_application_links.py:130` | `RETIRED_SLUGS` | *(cleared by migration)* | Placeholder/outdated | Migration clears both URLs and sets `is_active=False`. |
| Legacy listing `cocobod-tertiary-education-scholarship` | `backend/api/migrations/0003_fix_application_links.py:132` | `RETIRED_SLUGS` | *(cleared by migration)* | Placeholder/outdated | Retired legacy listing; migration clears both URLs and deactivates it. |
| Legacy listing `chirano-sefwiman-community-scholarship` | `backend/api/migrations/0003_fix_application_links.py:133` | `RETIRED_SLUGS` | *(cleared by migration)* | Placeholder/outdated | Retired legacy listing; migration clears both URLs and deactivates it. |
| Legacy listing `caroline-excellence-award-scheme` | `backend/api/migrations/0003_fix_application_links.py:134` | `RETIRED_SLUGS` | *(cleared by migration)* | Placeholder/outdated | Retired legacy listing; migration clears both URLs and deactivates it. |
| Legacy listing `ingressive-for-good-scholarship` | `backend/api/migrations/0003_fix_application_links.py:135` | `RETIRED_SLUGS` | *(cleared by migration)* | Placeholder/outdated | Retired legacy listing; migration clears both URLs and deactivates it. |

## Retest QA results — desktop and mobile (2026-12-29)

**Build tested:** branch `chore/audit-opportunity-links` at `origin/main` (`8611ac8`), fresh seeded SQLite database in a temporary backend copy (20 total listings, 18 active, 6 retired slugs hidden/404), Django API on `127.0.0.1:8000`, production frontend build (`next build`) served with `next start` on `localhost:3000`. Desktop viewport 1440×900 and mobile viewport 390×844 (touch, mobile user agent) driven with headless Chrome.

| Check | Desktop | Mobile |
|---|---|---|
| Homepage loads (HTTP 200, hero H1) | Pass | Pass |
| No horizontal page overflow (home, listings, all 18 detail pages) | Pass | Pass |
| Hero carousel (4 slides/buttons; select image 2 → `aria-pressed=true`, `data-active=true`) | Pass | Pass |
| Hero chip `Scholarships` → `/opportunities?kind=scholarship`, filter active, 7 results | Pass | Pass |
| Homepage search `MTN` → `/opportunities?q=MTN`, `1 opportunity for “MTN”`, card `MTN Bright Scholarship`; card opens detail page | Pass | Pass |
| Main navigation to `/opportunities` (desktop nav link; mobile menu `Open menu` → `All opportunities`) | Pass | Pass |
| Default open-only list shows 11 open listings (matches API `is_open` count) | Pass | Pass |
| All 18 active detail pages load (HTTP 200) with correct title; Apply href = API `application_url`, Source href = API `source_url`; `target="_blank"` and `rel` includes `noopener` | 18/18 Pass | 18/18 Pass |
| All 6 retired slugs return 404 (`alx-software-engineering-programme`, `google-africa-developer-scholarship`, `cocobod-tertiary-education-scholarship`, `chirano-sefwiman-community-scholarship`, `caroline-excellence-award-scheme`, `ingressive-for-good-scholarship`) | Pass | Pass |
| Homepage first featured card opens its detail page | Pass | Pass |
| Page errors / unexpected console errors | None | None (final runs; console 404s were the intentional retired-slug checks) |

**Repository checks run for this branch:**
- `python manage.py check` — clean.
- `python manage.py test api` — 84/84 OK (Python 3.14.4, Django 6.1.4 in WSL; SQLite test DB).
- `node --test frontend/tests/pagination.test.mjs` — 21/21 pass.
- `npm run build` (Next.js 15.5.31) — compiled successfully; production build served with `next start` for the browser retest.
- Live URL retest: 38 unique current URLs checked; 27 HTTP 200, 9 redirects (final HTTP 200), 1 HTTP 403 (DAAD EPOS), 1 connection timeout (GETFund source). Details in the table above.

**Not verified:** PostgreSQL migration 0003 was not run (no PostgreSQL/Docker/psql available locally; same caveat recorded on SCRUM-14). No application code, seed data, or links were changed in SCRUM-18; this is an audit/QA documentation change only.

## Appendix A — Legacy / test-only URLs (not current opportunity links)

These URLs remain in the untracked, git-ignored local database (`backend/db.sqlite3`, pre-migration state) and/or as fixtures in `backend/api/test_application_links.py` and `backend/api/tests.py`. They are not emitted by current seed data; they are listed for completeness.

| # | URL | Status | Details | Found in (legacy/test sources) |
|---:|---|---|---|---|
| 1 | `https://www.linkedin.com/jobs/` | Placeholder/outdated | HTTP 200, but a generic LinkedIn jobs page — not an opportunity-specific link. | test fixture: `backend/api/test_application_links.py:121, 209`; ignored DB: `backend/db.sqlite3` row 15 (application_url), row 16 (application_url), row 17 (application_url), row 18 (application_url), row 19 (application_url) |
| 2 | `https://www.standardbank.com/gh/` | HTTP 403 |  | test fixture: `backend/api/test_application_links.py:122`; ignored DB: `backend/db.sqlite3` row 15 (source_url) |
| 3 | `https://gads.andela.com/` | Placeholder/outdated | Redirects (2 hops, HTTP 200) to archived https://alcwithgoogle.gitbook.io/gads-2022 — retired programme. | test fixture: `backend/api/test_application_links.py:130, 131`; ignored DB: `backend/db.sqlite3` row 10 (application_url), row 10 (source_url) |
| 4 | `https://mtn.com.gh/mtn-ghana-foundation/` | Redirect | 1 hop → https://mtn.com.gh/newsabout/mtn-ghana-foundation-announces-support-for-140-micro-and-small-businesses-confirms-five-million-cedis-investment-in-500-businesses-in-5-years/ (unrelated news article; outdated). | test fixture: `backend/api/test_application_links.py:191, 192`; ignored DB: `backend/db.sqlite3` row 7 (application_url), row 7 (source_url) |
| 5 | `https://kglfoundation.org/assets/doc/KGL-Foundation-Scholarship.html` | HTTP 404 |  | test fixture: `backend/api/test_application_links.py:200` |
| 6 | `https://unicheckgh.com/scholarships` | HTTP 200 |  | test fixture: `backend/api/test_application_links.py:201, 231` |
| 7 | `https://www.pwc.com/gh/en/careers.html` | HTTP 403 | First request timed out; retry returned HTTP 403 (likely bot protection). | test fixture: `backend/api/test_application_links.py:210`; ignored DB: `backend/db.sqlite3` row 18 (source_url) |
| 8 | `https://www.alxafrica.com/` | HTTP 200 |  | test fixture: `backend/api/test_application_links.py:219, 220`; ignored DB: `backend/db.sqlite3` row 9 (application_url), row 9 (source_url) |
| 9 | `https://www.ingressive.org/scholarships` | Placeholder/outdated | DNS does not resolve (dead domain). | test fixture: `backend/api/test_application_links.py:230` |
| 10 | `https://example.com/apply` | Placeholder/outdated | HTTP 404; example.com test placeholder. | test fixture: `backend/api/test_application_links.py:238, 269` |
| 11 | `https://example.com/` | Placeholder/outdated | HTTP 200; example.com test placeholder. | test fixture: `backend/api/test_application_links.py:239, 270` |
| 12 | `https://mastercardfdn.org/all/scholars/` | Redirect | 1 hop(s) → https://mastercardfdn.org/en/what-we-do/our-programs/mastercard-foundation-scholars-program/ | ignored DB: `backend/db.sqlite3` row 1 (application_url), row 1 (source_url) |
| 13 | `https://cscuk.fcdo.gov.uk/scholarships/commonwealth-shared-scholarships/` | Redirect | 1 hop(s) → https://cscuk.fcdo.gov.uk/scholarships/commonwealth-shared-scholarships-applications/ | ignored DB: `backend/db.sqlite3` row 2 (application_url), row 2 (source_url) |
| 14 | `https://erasmus-plus.ec.europa.eu/opportunities/opportunities-for-individuals/students/erasmus-mundus-joint-masters-scholarships` | Redirect | 1 hop(s) → https://erasmus-plus.ec.europa.eu/opportunities/individuals/students/erasmus-mundus-joint-masters | ignored DB: `backend/db.sqlite3` row 4 (application_url), row 4 (source_url) |
| 15 | `https://scholarships.gov.gh/` | HTTP 200 |  | ignored DB: `backend/db.sqlite3` row 5 (application_url), row 5 (source_url) |
| 16 | `https://gnpcghana.com/` | Placeholder/outdated | TLS certificate hostname mismatch; connection cannot be verified. | ignored DB: `backend/db.sqlite3` row 6 (application_url), row 6 (source_url) |
| 17 | `https://amalitech.com/aws-restart/` | HTTP 404 |  | ignored DB: `backend/db.sqlite3` row 8 (application_url), row 8 (source_url) |
| 18 | `https://gh.usembassy.gov/education-culture/fulbright-program/` | HTTP 404 |  | ignored DB: `backend/db.sqlite3` row 11 (application_url), row 11 (source_url) |
| 19 | `https://mandelarhodes.org/scholarship/` | Redirect | 1 hop(s) → https://www.mandelarhodes.org/scholarship/ | ignored DB: `backend/db.sqlite3` row 12 (application_url), row 12 (source_url) |
| 20 | `https://www.worldlearning.org/project/global-undergraduate-exchange-program/` | Redirect | 1 hop(s) → https://www.worldlearning.org/program/global-undergraduate-exchange-program/ | ignored DB: `backend/db.sqlite3` row 13 (application_url), row 13 (source_url) |
| 21 | `https://erasmus-plus.ec.europa.eu/opportunities/opportunities-for-individuals/students` | Redirect | 1 hop(s) → https://erasmus-plus.ec.europa.eu/opportunities/individuals/students | ignored DB: `backend/db.sqlite3` row 14 (application_url), row 14 (source_url) |
| 22 | `https://www.amazon.jobs/en/teams/internships-for-students` | Redirect | 1 hop(s) → https://atoz.amazon/en-us/jobs/career-programs/university/internships#origurl=https%3A%2F%2Fwww.amazon.jobs%2Fen%2Fteams%2Finternships-for-students | ignored DB: `backend/db.sqlite3` row 17 (source_url) |
| 23 | `https://careers.microsoft.com/students/` | Redirect | 1 hop(s) → https://careers.microsoft.com/v2/global/en/students | ignored DB: `backend/db.sqlite3` row 19 (source_url) |
| 24 | `https://www.alueducation.com/` | HTTP 200 |  | ignored DB: `backend/db.sqlite3` row 20 (application_url), row 20 (source_url) |

Notes:
- `backend/db.sqlite3` is listed in `.gitignore` (line 7) and is not tracked by Git; its `api_opportunity` rows still contain the pre-migration URLs.
- `backend/api/tests.py` also contains the placeholder `https://example.com/apply` at lines 30 and 239 (same `example.com` placeholder already listed above).
- The 6 listings in `RETIRED_SLUGS` have their URLs cleared by migration 0003; legacy values for ALX (`https://www.alxafrica.com/`, test fixture lines 219-220), GADS (`https://gads.andela.com/`, test fixture lines 130-131), and Ingressive (`https://www.ingressive.org/scholarships`, line 230) are included above.

## Appendix B — Non-opportunity URLs reviewed and excluded

The following URL-bearing files were checked but contain no scholarship/opportunity destination links:
- `frontend/components/OpportunityCard.tsx:12` and `frontend/app/opportunities/[slug]/page.tsx:46` — Unsplash image URLs only.
- `backend/api/management/commands/seed.py:19` — Unsplash image URL template used for `image_url` fields.
- `backend/api/migrations/0003_fix_application_links.py`, `backend/api/management/commands/seed.py`, and API routes (`backend/api/views.py`, `backend/api/serializers.py`, `backend/api/urls.py`, `backend/scholarpulse/urls.py`) — no hardcoded external opportunity URLs beyond the links audited above.
- `backend/api/google_auth.py:21` — Google OpenID issuer (`https://accounts.google.com`), not an opportunity link.
- `frontend/lib/api.ts`, `docker-compose.yml`, `.env` examples, CI workflow, README/CONTRIBUTING — localhost/API base URLs only.
- `frontend/package-lock.json`, `frontend/package.json` — npm registry/funding URLs for dependencies.
- `README.md`, `CHANGELOG.md`, `CODE_OF_CONDUCT.md`, `.github/ISSUE_TEMPLATE/config.yml` — documentation/repository links only.
