// 📚 Wiki: the libraries an offline drive can hold, from Kiwix's catalog (library.kiwix.org, read 2026-12-22): each one's
// file, where it downloads from (download.kiwix.org/zim/<path>), its exact size, its date. Newer versions come out
// every few months; the drive's prepare script asks Kiwix for the newest of each by its name when it runs.
// Kiwix's content is free (each source's own licence: Wikipedia CC BY-SA, iFixit CC BY-NC-SA, and so on).

export const CATALOG_DATE = '2026-12-22';
export const GROUPS = [['core', '📖 Wikipedia'], ['medical', '🩺 Medical'], ['repair', '🔧 Repair & self-reliance'], ['books', '📚 Books & more'], ['test', '🧪 Try it first']];
/** { file, path, bytes, date, group, name, note, pick (chosen at first) } */
export const LIBRARIES = [
 {
  "file": "wikipedia_en_all_maxi_2026-08.zim",
  "path": "wikipedia/wikipedia_en_all_maxi_2026-08.zim",
  "bytes": 127418087648,
  "date": "2026-08-25",
  "group": "core",
  "name": "Wikipedia: everything, with pictures",
  "note": "The whole English Wikipedia (about 7 million articles) with its images. The one to have.",
  "pick": true
 },
 {
  "file": "wikipedia_en_all_nopic_2026-06.zim",
  "path": "wikipedia/wikipedia_en_all_nopic_2026-06.zim",
  "bytes": 52690706555,
  "date": "2026-06-17",
  "group": "core",
  "name": "Wikipedia: everything, no pictures",
  "note": "Every article, text only: for a smaller drive.",
  "pick": false
 },
 {
  "file": "wikipedia_en_all_mini_2026-09.zim",
  "path": "wikipedia/wikipedia_en_all_mini_2026-09.zim",
  "bytes": 14386799064,
  "date": "2026-09-09",
  "group": "core",
  "name": "Wikipedia: intros only",
  "note": "Each article's opening and its infobox: small enough for a phone.",
  "pick": false
 },
 {
  "file": "wikipedia_en_medicine_maxi_2026-10.zim",
  "path": "wikipedia/wikipedia_en_medicine_maxi_2026-10.zim",
  "bytes": 1864210320,
  "date": "2026-10-10",
  "group": "medical",
  "name": "WikiMed (with pictures)",
  "note": "Wikipedia's medicine, anatomy and health articles (about 50,000), with images.",
  "pick": true
 },
 {
  "file": "wikipedia_en_medicine_nopic_2026-10.zim",
  "path": "wikipedia/wikipedia_en_medicine_nopic_2026-10.zim",
  "bytes": 1047708415,
  "date": "2026-10-10",
  "group": "medical",
  "name": "WikiMed (no pictures)",
  "note": "The same, text only.",
  "pick": false
 },
 {
  "file": "wikipedia_en_medicine_mini_2026-10.zim",
  "path": "wikipedia/wikipedia_en_medicine_mini_2026-10.zim",
  "bytes": 174350854,
  "date": "2026-10-10",
  "group": "medical",
  "name": "WikiMed (intros only)",
  "note": "Each medical article's opening.",
  "pick": false
 },
 {
  "file": "mdwiki_en_all_maxi_2025-11.zim",
  "path": "other/mdwiki_en_all_maxi_2025-11.zim",
  "bytes": 2302838768,
  "date": "2025-11-12",
  "group": "medical",
  "name": "MDWiki medical encyclopedia",
  "note": "WikiProject Medicine's own encyclopedia, written for readers and checked by doctors.",
  "pick": true
 },
 {
  "file": "nhs.uk_en_medicines_2026-09b.zim",
  "path": "zimit/nhs.uk_en_medicines_2026-09b.zim",
  "bytes": 15322705,
  "date": "2026-09-18",
  "group": "medical",
  "name": "NHS Medicines A to Z",
  "note": "What common medicines are for, doses and side effects (UK NHS).",
  "pick": true
 },
 {
  "file": "zimgit-medicine_en_2024-08.zim",
  "path": "other/zimgit-medicine_en_2024-08.zim",
  "bytes": 70179585,
  "date": "2024-08-29",
  "group": "medical",
  "name": "Medical library (first aid manuals)",
  "note": "First-aid and field medicine manuals in one small library.",
  "pick": true
 },
 {
  "file": "irp.fas.org_en_military-medicine_2026-10.zim",
  "path": "zimit/irp.fas.org_en_military-medicine_2026-10.zim",
  "bytes": 64986090,
  "date": "2026-10-31",
  "group": "medical",
  "name": "Military medicine",
  "note": "Field and emergency medicine manuals.",
  "pick": true
 },
 {
  "file": "wwwnc.cdc.gov_en_all_2024-11.zim",
  "path": "zimit/wwwnc.cdc.gov_en_all_2024-11.zim",
  "bytes": 178326622,
  "date": "2024-11-14",
  "group": "medical",
  "name": "CDC Travelers' Health",
  "note": "Diseases, vaccines and staying well when travelling (US CDC).",
  "pick": false
 },
 {
  "file": "medicalsciences.stackexchange.com_en_all_2026-10.zim",
  "path": "stack_exchange/medicalsciences.stackexchange.com_en_all_2026-10.zim",
  "bytes": 60659941,
  "date": "2026-10-20",
  "group": "medical",
  "name": "Medical Sciences Q&A",
  "note": "Questions and answers from Stack Exchange.",
  "pick": false
 },
 {
  "file": "quickguidesformedicine_en_all_2026-11.zim",
  "path": "videos/quickguidesformedicine_en_all_2026-11.zim",
  "bytes": 527714037,
  "date": "2026-11-30",
  "group": "medical",
  "name": "Quick guides for medicine (videos)",
  "note": "Short video lessons for clinicians.",
  "pick": false
 },
 {
  "file": "ifixit_en_all_2026-12.zim",
  "path": "ifixit/ifixit_en_all_2026-12.zim",
  "bytes": 4261438116,
  "date": "2026-12-10",
  "group": "repair",
  "name": "iFixit repair guides",
  "note": "Step-by-step repair guides for phones, appliances, cars, tools and more, with photos.",
  "pick": true
 },
 {
  "file": "diy.stackexchange.com_en_all_2026-10.zim",
  "path": "stack_exchange/diy.stackexchange.com_en_all_2026-10.zim",
  "bytes": 2086024326,
  "date": "2026-10-19",
  "group": "repair",
  "name": "Home Improvement Q&A",
  "note": "Electrics, plumbing, building and fixing things, from Stack Exchange.",
  "pick": true
 },
 {
  "file": "gardening.stackexchange.com_en_all_2026-10.zim",
  "path": "stack_exchange/gardening.stackexchange.com_en_all_2026-10.zim",
  "bytes": 933097375,
  "date": "2026-10-19",
  "group": "repair",
  "name": "Gardening & Landscaping Q&A",
  "note": "Growing food and keeping plants, from Stack Exchange.",
  "pick": true
 },
 {
  "file": "lrnselfreliance_en_all_2026-09.zim",
  "path": "videos/lrnselfreliance_en_all_2026-09.zim",
  "bytes": 3974043902,
  "date": "2026-09-26",
  "group": "repair",
  "name": "Learning Self-Reliance (videos)",
  "note": "Homesteading, food and practical skills videos.",
  "pick": false
 },
 {
  "file": "wikibooks_en_all_maxi_2026-10.zim",
  "path": "wikibooks/wikibooks_en_all_maxi_2026-10.zim",
  "bytes": 4739739728,
  "date": "2026-10-25",
  "group": "books",
  "name": "Wikibooks (with pictures)",
  "note": "Free textbooks and how-to manuals: cookbooks, first aid, languages, science.",
  "pick": true
 },
 {
  "file": "wikibooks_en_all_nopic_2026-10.zim",
  "path": "wikibooks/wikibooks_en_all_nopic_2026-10.zim",
  "bytes": 3544612812,
  "date": "2026-10-25",
  "group": "books",
  "name": "Wikibooks (no pictures)",
  "note": "The same, text only.",
  "pick": false
 },
 {
  "file": "gutenberg_en_all_2025-11.zim",
  "path": "gutenberg/gutenberg_en_all_2025-11.zim",
  "bytes": 221251590584,
  "date": "2025-11-25",
  "group": "books",
  "name": "Project Gutenberg (all books)",
  "note": "Over 70,000 classic books. Very large: check your drive first.",
  "pick": false
 },
 {
  "file": "wikivoyage_en_all_maxi_2026-12.zim",
  "path": "wikivoyage/wikivoyage_en_all_maxi_2026-12.zim",
  "bytes": 1081020568,
  "date": "2026-12-12",
  "group": "books",
  "name": "Wikivoyage travel guides",
  "note": "Places, getting around, staying safe.",
  "pick": false
 },
 {
  "file": "wiktionary_en_all_nopic_2026-11.zim",
  "path": "wiktionary/wiktionary_en_all_nopic_2026-11.zim",
  "bytes": 14847562421,
  "date": "2026-11-02",
  "group": "books",
  "name": "Wiktionary dictionary",
  "note": "Words, meanings and translations.",
  "pick": false
 },
 {
  "file": "wikipedia_en_ray-charles_maxi_2026-10.zim",
  "path": "wikipedia/wikipedia_en_ray-charles_maxi_2026-10.zim",
  "bytes": 29887083,
  "date": "2026-10-31",
  "group": "test",
  "name": "Test file: Ray Charles",
  "note": "A tiny Wikipedia (one topic) to try the drive before the big downloads.",
  "pick": true
 }
];
