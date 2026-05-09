# Dalil Search App - Data Source Audit

Tanggal audit: 29 April 2026
Status: draft awal untuk diskusi produk dan engineering

Laporan audit lokal:

- `reports/data-audit-report.md`
- `reports/data-audit-report.json`

## Ringkasan Keputusan Awal

Rekomendasi MVP:

1. Quran dan tafsir Indonesia: prioritaskan sumber Indonesia yang sudah menggabungkan teks Quran, terjemahan Kemenag, metadata ayat, dan tafsir Kemenag. Kandidat utama: `gadingnst/quran-api`, `renomureza/quran-api-id`, atau EQuran.id sebagai referensi pembanding.
2. Hadis Indonesia: `gadingnst/hadith-api` bisa dipakai sebagai kandidat terjemahan Indonesia, tetapi tidak boleh diposisikan sebagai coverage penuh. Audit lokal menemukan 38.102 baris untuk 9 kitab, sedangkan `mhashim6/Open-Hadith-Data` punya 62.169 baris untuk kitab yang sama.
3. Hadis Arab canonical: gunakan `mhashim6/Open-Hadith-Data` sebagai canonical Arabic baseline/pembanding karena lisensi lebih jelas dan coverage jauh lebih lengkap.
4. `AhmedBaset/hadith-json` berguna untuk JSON 17 kitab, tapi bukan kandidat utama untuk MVP Indonesia karena terjemahan English dan lisensi repo tidak terlihat jelas di halaman GitHub saat audit.
5. `islamAndAi/QURAN-NLP` cocok sebagai referensi NLP/semantic search, bukan canonical production dataset.

## Verdict Per Sumber

| Sumber | Jenis | Verdict | Kelebihan | Risiko / Catatan |
|---|---|---:|---|---|
| `fawazahmed0/quran-api` | Quran multibahasa | Maybe | Unlicense, CDN static, 90+ bahasa/440+ translation, no rate limit | Perlu pilih edition Indonesia yang kredibel; beberapa translation disebut bisa OCR/error; bukan khusus Kemenag/Indonesia-first |
| `gadingnst/quran-api` | Quran Indonesia + tafsir | Strong candidate | MIT, data Quran + terjemahan ID + tafsir Kemenag short/long + metadata + audio; data lokal tersedia di repo | Live API rate-limited; harus ingest dari repo/fork sendiri, bukan bergantung runtime live API |
| `renomureza/quran-api-id` | Quran Indonesia + tafsir | Strong candidate | MIT, Kemenag sebagai prioritas, tafsir Kemenag/Quraish/Jalalayn, metadata lengkap | Last release lama; perlu cek apakah data masih konsisten dan endpoint masih hidup |
| EQuran.id API | Quran Indonesia API publik | Reference / fallback | API aktif, v2, tafsir, audio, cache edge, no auth | Bukan repo dataset utama; perlu cek ToS dan jangan jadikan single dependency produksi tanpa cache/offline copy |
| `mhashim6/Open-Hadith-Data` | Hadis Arab 9 kitab CSV | Strong candidate for Arabic canonical | ODbL/DBCL, 9 kitab, versi dengan dan tanpa harakat, format CSV | Tidak ada terjemahan Indonesia; perlu mapping nomor/bab dan kemungkinan normalisasi tambahan |
| `gadingnst/hadith-api` | Hadis Indonesia 9 kitab | Translation candidate only | MIT, Arab + terjemahan Indonesia, 9 kitab, API dan file books | Data source tafsirq.com; audit lokal menunjukkan hanya 38.102 baris vs 62.169 di `mhashim6`; banyak nomor hilang, terutama Musnad Ahmad |
| `AhmedBaset/hadith-json` | Hadis Arab+English 17 kitab JSON | Maybe | 50.884 hadis, 17 kitab, struktur JSON enak, by_book/by_chapter | Terjemahan English, bukan Indonesia; ada known limitation Musnad Ahmad missing chapter 8-30; lisensi tidak terlihat jelas |
| `fawazahmed0/hadith-api` | Hadis API multi-language + grades | Strong reference / maybe source | Unlicense, static CDN, multiple languages, multiple grades, no rate limit | Perlu cek apakah ada edition Indonesia; struktur numbering harus dibandingkan |
| `sunnah-com/api` | Official Sunnah.com API code | Reference only | Source resmi untuk API Sunnah.com | Butuh API docs/token/ketentuan; bukan dataset bebas langsung untuk disalin |
| `islamAndAi/QURAN-NLP` | NLP corpus Quran/Hadis/Tafsir | Research reference | Apache-2.0, banyak corpus, tafsir, translation, notebook search | Campuran sumber dan dataset besar; perlu fact-check; cocok untuk eksperimen semantic, bukan MVP canonical |

## Kandidat Yang Belum Tervalidasi

Nama berikut belum bisa saya validasi dari pencarian cepat tanpa URL repo langsung:

- `kyb3r/quranic`
- `Quchluk/HadithRAG`
- `BalajSaleem/criterion`

Jika URL GitHub-nya tersedia, perlu audit terpisah untuk:

- lisensi,
- apakah mengandung dataset atau hanya kode contoh,
- model/vector store yang dipakai,
- apakah ada dependency berbayar,
- kualitas citation/ranking.

## Rekomendasi Pipeline MVP

### Tahap 1 - Quran + Tafsir

Canonical ingestion:

- Ambil data dari `gadingnst/quran-api` atau `renomureza/quran-api-id`.
- Cross-check jumlah ayat harus 6.236.
- Cross-check metadata surah harus 114.
- Simpan Arabic full, Arabic normalized, terjemahan ID, nomor surah/ayat, juz, page, revelation place, tafsir Kemenag short/long jika tersedia.
- Jangan panggil API publik langsung di runtime search; ingest ke PostgreSQL.

Validation checks:

- Tidak ada ayat tanpa `surah_number` dan `ayat_number`.
- Setiap surah punya jumlah ayat sesuai mushaf.
- Ayat sample dicek manual: Al-Fatihah 1, Al-Baqarah 183, Al-Baqarah 255, Al-Ikhlas 1-4.
- Arabic normalized tidak mengganti display Arabic full.

### Tahap 2 - Hadis Indonesia

Candidate ingestion:

- Ingest `mhashim6/Open-Hadith-Data` sebagai baseline Arabic canonical untuk 9 kitab.
- Ingest `gadingnst/hadith-api/books` sebagai kandidat terjemahan Indonesia per nomor hadis.
- Join berdasarkan `kitab_slug + hadis_number`.
- Jika nomor tersedia di `mhashim6` tetapi tidak tersedia di `gadingnst`, tampilkan Arabic-only atau sembunyikan dari MVP Indonesia sampai ada terjemahan yang tervalidasi.

Validation checks:

- Nomor hadis unik per kitab.
- Tidak ada teks Arab kosong.
- Terjemahan Indonesia boleh kosong di staging, tetapi record tersebut harus diberi `translation_status = missing`.
- Minimal 20 sample per kitab dicek manual.
- Simpan `source_dataset`, `source_url`, `license_note`, dan `validation_status`.

Risk decision:

- Jika provenance terjemahan Indonesia tidak cukup aman, MVP tetap bisa menampilkan Quran + hadis Arab terbatas, lalu label hadis Indonesia sebagai "beta" atau menunda hadis sampai data lebih kuat.

Audit lokal sementara:

| Kitab | `gadingnst` rows | `mhashim6` rows | Delta |
|---|---:|---:|---:|
| abu-daud | 4.419 | 4.590 | -171 |
| ahmad | 4.305 | 26.363 | -22.058 |
| bukhari | 6.638 | 7.008 | -370 |
| darimi | 2.949 | 3.367 | -418 |
| ibnu-majah | 4.285 | 4.332 | -47 |
| malik | 1.587 | 1.594 | -7 |
| muslim | 4.930 | 5.362 | -432 |
| nasai | 5.364 | 5.662 | -298 |
| tirmidzi | 3.625 | 3.891 | -266 |

Kesimpulan hadis:

- `gadingnst/hadith-api` punya field Arab dan terjemahan Indonesia lengkap untuk semua row yang ada.
- Tetapi banyak nomor tidak ada, sehingga ia tidak cocok sebagai satu-satunya source hadis.
- Musnad Ahmad paling bermasalah untuk klaim coverage karena hanya 4.305 dari 26.363 nomor.
- Untuk MVP, lebih aman mulai dari subset kitab/nomor yang punya Arab canonical dan terjemahan Indonesia, bukan 9 kitab penuh.

### Tahap 3 - Fatwa MUI / DSN-MUI

Belum ada dataset GitHub yang cukup meyakinkan dari pencarian cepat. Rekomendasi:

- Scrape/crawl sumber resmi MUI/DSN-MUI secara sopan.
- Simpan metadata, nomor fatwa, judul, tahun, lembaga, URL sumber, dan ringkasan internal.
- Simpan hash dokumen atau last-checked timestamp.
- Jangan mengandalkan hasil scrape satu kali tanpa validator URL aktif.

Validation checks:

- Setiap fatwa punya `url_sumber`.
- URL aktif saat ingestion dan saat periodic validation.
- Ringkasan harus dibedakan dari teks resmi.

## Perubahan PRD Yang Disarankan

1. Tambah tabel `source_registry`:
   - `id`
   - `name`
   - `url`
   - `license`
   - `content_rights_note`
   - `ingestion_method`
   - `last_audited_at`

2. Tambah kolom audit di tabel konten:
   - `source_dataset`
   - `source_url`
   - `source_record_id`
   - `license_note`
   - `validation_status`
   - `validated_at`
   - `translation_status`
   - `canonical_text_status`

3. Ubah acceptance criteria data:
   - MVP boleh punya `validation_status = pending` saat staging.
   - Production search hanya menampilkan record `validated` atau `accepted_with_note`.

4. Tambah pipeline state:
   - `raw`
   - `normalized`
   - `tagged`
   - `validated`
   - `published`

## Open Questions Baru

| ID | Pertanyaan | Rekomendasi Awal |
|---|---|---|
| DA-1 | Source Quran utama pilih `gadingnst/quran-api`, `renomureza/quran-api-id`, atau EQuran.id? | Mulai dari repo yang punya data offline, bukan API live. |
| DA-2 | Apakah terjemahan hadis dari tafsirq.com aman untuk produksi? | Audit izin dan attribution sebelum publish. |
| DA-3 | Apakah MVP wajib 9 kitab hadis penuh? | Tidak. Lebih aman subset tervalidasi dulu. |
| DA-4 | Fatwa: simpan full text atau ringkasan + link? | Ringkasan + link sumber resmi untuk MVP. |
| DA-5 | Semantic search masuk kapan? | Setelah canonical data dan keyword search stabil. |

## Next Action

1. Pilih 2 kandidat untuk di-clone/audit lokal:
   - `gadingnst/quran-api`
   - `gadingnst/hadith-api`
2. Buat script audit lokal:
   - hitung jumlah record,
   - cek field kosong,
   - cek duplikasi nomor,
   - sampling isi,
   - output JSON/CSV report.
3. Revisi PRD berdasarkan keputusan `source_registry` dan `validation_status`.
