# Data Audit Report

Generated: 2026-04-29T08:42:17.174Z

## Quran

- Source: gadingnst/quran-api
- File: `external\gadingnst-quran-api\data\quran.json`
- Surah count: 114
- Verse count: 6236/6236
- Arabic BOM count: 1
- Issues: none

| Field | Missing | Missing % |
|---|---:|---:|
| surahNameId | 0 | 0% |
| surahNameAr | 0 | 0% |
| revelationId | 0 | 0% |
| verseArabic | 0 | 0% |
| verseTranslationId | 0 | 0% |
| verseTafsirShortId | 0 | 0% |
| verseTafsirLongId | 0 | 0% |
| verseJuz | 0 | 0% |
| versePage | 0 | 0% |

## Hadith

- Source: gadingnst/hadith-api
- Directory: `external\gadingnst-hadith-api\books`
- Book count: 9
- Total hadith rows: 38102
- Missing Arabic: 0
- Missing Indonesian translation: 0
- Duplicate numbers: 0
- Number gaps: 24066

| Book | Rows | Number Range | Gaps | Missing Arabic | Missing ID Translation |
|---|---:|---:|---:|---:|---:|
| abu-daud | 4419 | 1-4590 | 171 | 0 | 0 |
| ahmad | 4305 | 1-26363 | 22058 | 0 | 0 |
| bukhari | 6638 | 1-7008 | 370 | 0 | 0 |
| darimi | 2949 | 1-3367 | 418 | 0 | 0 |
| ibnu-majah | 4285 | 1-4331 | 46 | 0 | 0 |
| malik | 1587 | 1-1594 | 7 | 0 | 0 |
| muslim | 4930 | 1-5362 | 432 | 0 | 0 |
| nasai | 5364 | 1-5662 | 298 | 0 | 0 |
| tirmidzi | 3625 | 1-3891 | 266 | 0 | 0 |

## Hadith Source Comparison

- Comparison source: mhashim6/Open-Hadith-Data
- Comparison license: ODbL 1.0 for database, DBCL 1.0 for contents
- Comparison total rows: 62169

| Book | Gadingnst Rows | Mhashim Rows | Delta | Gadingnst Range | Mhashim Range |
|---|---:|---:|---:|---:|---:|
| abu-daud | 4419 | 4590 | -171 | 1-4590 | 1-4590 |
| ahmad | 4305 | 26363 | -22058 | 1-26363 | 1-26363 |
| bukhari | 6638 | 7008 | -370 | 1-7008 | 1-7008 |
| darimi | 2949 | 3367 | -418 | 1-3367 | 1-3367 |
| ibnu-majah | 4285 | 4332 | -47 | 1-4331 | 1-4332 |
| malik | 1587 | 1594 | -7 | 1-1594 | 1-1594 |
| muslim | 4930 | 5362 | -432 | 1-5362 | 1-5362 |
| nasai | 5364 | 5662 | -298 | 1-5662 | 1-5662 |
| tirmidzi | 3625 | 3891 | -266 | 1-3891 | 1-3891 |

## Notes

- Quran dataset has correct 114 surahs and 6,236 verses in this audit.
- Quran Arabic text contains a BOM marker in at least one verse; ingestion should strip leading BOM characters.
- Hadith row counts are lower than max hadith numbers because numbering has gaps. This may be valid source numbering, but must be preserved and documented.
- Hadith dataset has Arabic and Indonesian translation fields filled for all audited rows.
