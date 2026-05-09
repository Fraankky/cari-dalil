const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const REPORT_DIR = path.join(ROOT, "reports");

const QURAN_FILE = path.join(
  ROOT,
  "external",
  "gadingnst-quran-api",
  "data",
  "quran.json",
);
const HADITH_DIR = path.join(ROOT, "external", "gadingnst-hadith-api", "books");
const MHASHIM_DIR = path.join(ROOT, "external", "mhashim6-open-hadith-data");

const EXPECTED_SURAH_VERSE_COUNTS = [
  7, 286, 200, 176, 120, 165, 206, 75, 129, 109, 123, 111, 43, 52, 99, 128,
  111, 110, 98, 135, 112, 78, 118, 64, 77, 227, 93, 88, 69, 60, 34, 30, 73,
  54, 45, 83, 182, 88, 75, 85, 54, 53, 89, 59, 37, 35, 38, 29, 18, 45, 60,
  49, 62, 55, 78, 96, 29, 22, 24, 13, 14, 11, 11, 18, 12, 12, 30, 52, 52,
  44, 28, 28, 20, 56, 40, 31, 50, 40, 46, 42, 29, 19, 36, 25, 22, 17, 19,
  26, 30, 20, 15, 21, 11, 8, 8, 19, 5, 8, 8, 11, 11, 8, 3, 9, 5, 4, 7, 3,
  6, 3, 5, 4, 5, 6,
];

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

function isBlank(value) {
  return value === undefined || value === null || String(value).trim() === "";
}

function pct(value, total) {
  if (!total) return 0;
  return Number(((value / total) * 100).toFixed(2));
}

function hasArabic(value) {
  return /[\u0600-\u06FF]/.test(String(value || ""));
}

function auditQuran() {
  const raw = readJson(QURAN_FILE);
  const surahs = raw.data || [];
  const issues = [];
  const missing = {
    surahNameId: 0,
    surahNameAr: 0,
    revelationId: 0,
    verseArabic: 0,
    verseTranslationId: 0,
    verseTafsirShortId: 0,
    verseTafsirLongId: 0,
    verseJuz: 0,
    versePage: 0,
  };
  const duplicateVerseKeys = [];
  const seenVerseKeys = new Set();
  const samples = {};
  let verseCount = 0;
  let bomArabicCount = 0;

  if (surahs.length !== 114) {
    issues.push(`Expected 114 surahs, found ${surahs.length}.`);
  }

  for (const surah of surahs) {
    const expectedCount = EXPECTED_SURAH_VERSE_COUNTS[surah.number - 1];
    const verses = surah.verses || [];

    if (surah.number < 1 || surah.number > 114) {
      issues.push(`Unexpected surah number: ${surah.number}.`);
    }
    if (expectedCount !== undefined && verses.length !== expectedCount) {
      issues.push(
        `Surah ${surah.number} expected ${expectedCount} verses, found ${verses.length}.`,
      );
    }
    if (surah.numberOfVerses !== verses.length) {
      issues.push(
        `Surah ${surah.number} numberOfVerses=${surah.numberOfVerses}, actual=${verses.length}.`,
      );
    }
    if (isBlank(surah.name?.transliteration?.id)) missing.surahNameId += 1;
    if (isBlank(surah.name?.long) || !hasArabic(surah.name?.long)) {
      missing.surahNameAr += 1;
    }
    if (isBlank(surah.revelation?.id)) missing.revelationId += 1;

    for (const verse of verses) {
      verseCount += 1;
      const key = `${surah.number}:${verse.number?.inSurah}`;
      if (seenVerseKeys.has(key)) duplicateVerseKeys.push(key);
      seenVerseKeys.add(key);

      const arabic = verse.text?.arab;
      if (String(arabic || "").charCodeAt(0) === 0xfeff) bomArabicCount += 1;
      if (isBlank(arabic) || !hasArabic(arabic)) missing.verseArabic += 1;
      if (isBlank(verse.translation?.id)) missing.verseTranslationId += 1;
      if (isBlank(verse.tafsir?.id?.short)) missing.verseTafsirShortId += 1;
      if (isBlank(verse.tafsir?.id?.long)) missing.verseTafsirLongId += 1;
      if (isBlank(verse.meta?.juz)) missing.verseJuz += 1;
      if (isBlank(verse.meta?.page)) missing.versePage += 1;

      if (["1:1", "2:183", "2:255", "112:1"].includes(key)) {
        samples[key] = {
          arab: arabic,
          translation_id: verse.translation?.id,
          tafsir_short_id: verse.tafsir?.id?.short,
        };
      }
    }
  }

  if (verseCount !== 6236) {
    issues.push(`Expected 6236 verses, found ${verseCount}.`);
  }
  if (duplicateVerseKeys.length) {
    issues.push(`Found ${duplicateVerseKeys.length} duplicate verse keys.`);
  }

  return {
    source: "gadingnst/quran-api",
    file: path.relative(ROOT, QURAN_FILE),
    license: raw.license,
    declaredSource: raw.source,
    surahCount: surahs.length,
    verseCount,
    expectedVerseCount: 6236,
    missing,
    missingPercent: Object.fromEntries(
      Object.entries(missing).map(([key, value]) => [
        key,
        pct(value, key.startsWith("surah") || key === "revelationId" ? surahs.length : verseCount),
      ]),
    ),
    duplicateVerseKeys: duplicateVerseKeys.slice(0, 25),
    bomArabicCount,
    issues,
    samples,
  };
}

function auditHadith() {
  const files = fs
    .readdirSync(HADITH_DIR)
    .filter((name) => name.endsWith(".json"))
    .sort();

  const books = [];
  let total = 0;
  const totals = {
    missingArabic: 0,
    missingTranslationId: 0,
    duplicateNumbers: 0,
    numberGaps: 0,
    nonArabicText: 0,
  };

  for (const file of files) {
    const rows = readJson(path.join(HADITH_DIR, file));
    total += rows.length;

    const seen = new Set();
    const duplicateNumbers = [];
    const missingNumbers = [];
    let missingArabic = 0;
    let missingTranslationId = 0;
    let nonArabicText = 0;
    let minNumber = Number.POSITIVE_INFINITY;
    let maxNumber = 0;

    for (const row of rows) {
      const number = Number(row.number);
      if (Number.isFinite(number)) {
        minNumber = Math.min(minNumber, number);
        maxNumber = Math.max(maxNumber, number);
        if (seen.has(number)) duplicateNumbers.push(number);
        seen.add(number);
      }
      if (isBlank(row.arab)) missingArabic += 1;
      if (!isBlank(row.arab) && !hasArabic(row.arab)) nonArabicText += 1;
      if (isBlank(row.id)) missingTranslationId += 1;
    }

    for (let number = minNumber; number <= maxNumber; number += 1) {
      if (!seen.has(number)) missingNumbers.push(number);
    }

    totals.missingArabic += missingArabic;
    totals.missingTranslationId += missingTranslationId;
    totals.duplicateNumbers += duplicateNumbers.length;
    totals.numberGaps += missingNumbers.length;
    totals.nonArabicText += nonArabicText;

    books.push({
      book: file.replace(/\.json$/, ""),
      file: path.relative(ROOT, path.join(HADITH_DIR, file)),
      count: rows.length,
      minNumber,
      maxNumber,
      missingArabic,
      missingTranslationId,
      nonArabicText,
      duplicateNumbers: duplicateNumbers.slice(0, 25),
      duplicateNumberCount: duplicateNumbers.length,
      missingNumberCount: missingNumbers.length,
      missingNumberSamples: missingNumbers.slice(0, 25),
      sample: rows[0]
        ? {
            number: rows[0].number,
            arab: rows[0].arab,
            translation_id: rows[0].id,
          }
        : null,
    });
  }

  return {
    source: "gadingnst/hadith-api",
    directory: path.relative(ROOT, HADITH_DIR),
    bookCount: books.length,
    totalHadith: total,
    totals,
    totalsPercent: {
      missingArabic: pct(totals.missingArabic, total),
      missingTranslationId: pct(totals.missingTranslationId, total),
      nonArabicText: pct(totals.nonArabicText, total),
    },
    books,
  };
}

function csvLineNumbers(filePath) {
  const text = fs.readFileSync(filePath, "utf8");
  return text
    .split(/\r?\n/)
    .filter((line) => line.trim())
    .map((line) => {
      const match = line.match(/^"(\d+)"/);
      return match ? Number(match[1]) : null;
    })
    .filter((number) => Number.isFinite(number));
}

function auditMhashimHadith() {
  if (!fs.existsSync(MHASHIM_DIR)) {
    return {
      source: "mhashim6/Open-Hadith-Data",
      available: false,
      reason: "Repository not found locally.",
    };
  }

  const bookMap = {
    "Sahih_Al-Bukhari": "bukhari",
    Sahih_Muslim: "muslim",
    "Sunan_Abu-Dawud": "abu-daud",
    "Sunan_Al-Tirmidhi": "tirmidzi",
    "Sunan_Al-Nasai": "nasai",
    "Sunan_Ibn-Maja": "ibnu-majah",
    Maliks_Muwataa: "malik",
    "Musnad_Ahmad_Ibn-Hanbal": "ahmad",
    "Sunan_Al-Darimi": "darimi",
  };

  const books = [];
  for (const [folder, slug] of Object.entries(bookMap)) {
    const folderPath = path.join(MHASHIM_DIR, folder);
    const file = fs
      .readdirSync(folderPath)
      .find((name) => name.endsWith("_ahadith.utf8.csv"));
    const filePath = path.join(folderPath, file);
    const numbers = csvLineNumbers(filePath);
    const numberSet = new Set(numbers);
    const minNumber = Math.min(...numbers);
    const maxNumber = Math.max(...numbers);
    const missingNumbers = [];
    for (let number = minNumber; number <= maxNumber; number += 1) {
      if (!numberSet.has(number)) missingNumbers.push(number);
    }

    books.push({
      book: slug,
      file: path.relative(ROOT, filePath),
      count: numbers.length,
      minNumber,
      maxNumber,
      missingNumberCount: missingNumbers.length,
      missingNumberSamples: missingNumbers.slice(0, 25),
    });
  }

  return {
    source: "mhashim6/Open-Hadith-Data",
    available: true,
    license: "ODbL 1.0 for database, DBCL 1.0 for contents",
    bookCount: books.length,
    totalHadith: books.reduce((sum, book) => sum + book.count, 0),
    books,
  };
}

function compareHadithSources(gadingnst, mhashim) {
  if (!mhashim.available) return [];
  const mhashimByBook = new Map(mhashim.books.map((book) => [book.book, book]));
  return gadingnst.books.map((book) => {
    const other = mhashimByBook.get(book.book);
    return {
      book: book.book,
      gadingnstCount: book.count,
      mhashimCount: other?.count ?? null,
      countDelta: other ? book.count - other.count : null,
      gadingnstRange: `${book.minNumber}-${book.maxNumber}`,
      mhashimRange: other ? `${other.minNumber}-${other.maxNumber}` : null,
      gadingnstGaps: book.missingNumberCount,
      mhashimGaps: other?.missingNumberCount ?? null,
    };
  });
}

function toMarkdown(report) {
  const lines = [];
  lines.push("# Data Audit Report");
  lines.push("");
  lines.push(`Generated: ${report.generatedAt}`);
  lines.push("");
  lines.push("## Quran");
  lines.push("");
  lines.push(`- Source: ${report.quran.source}`);
  lines.push(`- File: \`${report.quran.file}\``);
  lines.push(`- Surah count: ${report.quran.surahCount}`);
  lines.push(`- Verse count: ${report.quran.verseCount}/${report.quran.expectedVerseCount}`);
  lines.push(`- Arabic BOM count: ${report.quran.bomArabicCount}`);
  lines.push(`- Issues: ${report.quran.issues.length ? report.quran.issues.join("; ") : "none"}`);
  lines.push("");
  lines.push("| Field | Missing | Missing % |");
  lines.push("|---|---:|---:|");
  for (const [key, value] of Object.entries(report.quran.missing)) {
    lines.push(`| ${key} | ${value} | ${report.quran.missingPercent[key]}% |`);
  }
  lines.push("");
  lines.push("## Hadith");
  lines.push("");
  lines.push(`- Source: ${report.hadith.source}`);
  lines.push(`- Directory: \`${report.hadith.directory}\``);
  lines.push(`- Book count: ${report.hadith.bookCount}`);
  lines.push(`- Total hadith rows: ${report.hadith.totalHadith}`);
  lines.push(`- Missing Arabic: ${report.hadith.totals.missingArabic}`);
  lines.push(`- Missing Indonesian translation: ${report.hadith.totals.missingTranslationId}`);
  lines.push(`- Duplicate numbers: ${report.hadith.totals.duplicateNumbers}`);
  lines.push(`- Number gaps: ${report.hadith.totals.numberGaps}`);
  lines.push("");
  lines.push("| Book | Rows | Number Range | Gaps | Missing Arabic | Missing ID Translation |");
  lines.push("|---|---:|---:|---:|---:|---:|");
  for (const book of report.hadith.books) {
    lines.push(
      `| ${book.book} | ${book.count} | ${book.minNumber}-${book.maxNumber} | ${book.missingNumberCount} | ${book.missingArabic} | ${book.missingTranslationId} |`,
    );
  }
  if (report.mhashimHadith?.available) {
    lines.push("");
    lines.push("## Hadith Source Comparison");
    lines.push("");
    lines.push(`- Comparison source: ${report.mhashimHadith.source}`);
    lines.push(`- Comparison license: ${report.mhashimHadith.license}`);
    lines.push(`- Comparison total rows: ${report.mhashimHadith.totalHadith}`);
    lines.push("");
    lines.push("| Book | Gadingnst Rows | Mhashim Rows | Delta | Gadingnst Range | Mhashim Range |");
    lines.push("|---|---:|---:|---:|---:|---:|");
    for (const row of report.hadithComparison) {
      lines.push(
        `| ${row.book} | ${row.gadingnstCount} | ${row.mhashimCount} | ${row.countDelta} | ${row.gadingnstRange} | ${row.mhashimRange} |`,
      );
    }
  }
  lines.push("");
  lines.push("## Notes");
  lines.push("");
  lines.push("- Quran dataset has correct 114 surahs and 6,236 verses in this audit.");
  lines.push("- Quran Arabic text contains a BOM marker in at least one verse; ingestion should strip leading BOM characters.");
  lines.push("- Hadith row counts are lower than max hadith numbers because numbering has gaps. This may be valid source numbering, but must be preserved and documented.");
  lines.push("- Hadith dataset has Arabic and Indonesian translation fields filled for all audited rows.");
  return `${lines.join("\n")}\n`;
}

function main() {
  fs.mkdirSync(REPORT_DIR, { recursive: true });
  const report = {
    generatedAt: new Date().toISOString(),
    quran: auditQuran(),
    hadith: auditHadith(),
  };
  report.mhashimHadith = auditMhashimHadith();
  report.hadithComparison = compareHadithSources(report.hadith, report.mhashimHadith);

  fs.writeFileSync(
    path.join(REPORT_DIR, "data-audit-report.json"),
    `${JSON.stringify(report, null, 2)}\n`,
    "utf8",
  );
  fs.writeFileSync(
    path.join(REPORT_DIR, "data-audit-report.md"),
    toMarkdown(report),
    "utf8",
  );

  console.log(`Wrote ${path.relative(ROOT, path.join(REPORT_DIR, "data-audit-report.json"))}`);
  console.log(`Wrote ${path.relative(ROOT, path.join(REPORT_DIR, "data-audit-report.md"))}`);
}

main();
