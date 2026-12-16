# ARC field results

`/results/comfort/` and `/results/tanks/`: live results pages for the House 5
comfort survey and the tank monitoring form. Pick one round, several or all from
the dates menu; the plain listing (Part 1) and the infographic (Part 2) are
worked out in the browser for whatever is ticked. The banner at the top always
says which responses are on screen.

## Where the data comes from

**No responses are stored in this repository.** It is public. Each page asks its
form's own Apps Script (the same web app the form posts to, URLs in
`config.js`) with `{action: 'results', code}`. A right code returns every row of
the Responses tab, **minus the `name` and `device` columns**, plus a signed
30-day pass that the browser keeps so the code isn't asked for again. Five wrong
codes in 15 minutes lock the results for 15 minutes.

## Setting up (once)

1. Survey sheet → Extensions → Apps Script: paste `survey/apps-script.gs`,
   Deploy → Manage deployments → edit (pencil) → Version: **New version** →
   Deploy. Keep the same deployment so the /exec URL doesn't change.
2. Tank sheet → Apps Script: same with `tanks/apps-script.gs`.
3. In **both** projects, Project Settings → Script properties → add
   `RESULTS_CODE` with the same value. (On the survey, ACCESS_CODE also opens
   the results if RESULTS_CODE is not set.)

## Translations (optional)

Add a tab called `Translations` to the survey sheet with the header
`uid | b8_why_no_fan_en | c13_feel_words_en | c14_more_detail_en | d25_seasonal_en | e_notes_en`.
Rows matched by `uid` show their English in grey under the Swahili. Like the
responses, these stay in the sheet and are only sent with the results code.

## Notes

- A folded **Quick read** box at the foot of Part 2 gives a few light conclusions
  from simple rules (`comfortTakeaways` / `tankTakeaways` in `app.js`): changes
  since the previous round, words vs scale, fan avoidance for health reasons,
  wide splits within one bedroom, mosquito hotspots, repeat tank problems.
  It is left out of print.
- **CSV** (next to Print / PDF) downloads the raw rows for the rounds ticked in the
  Dates menu: one line per response, a `round` column first, every column the
  sheet sends, then any `*_en` columns from the Translations tab. UTF-8 with BOM
  so Excel shows Swahili correctly. Made in the browser; nothing is stored.
- The pages read the sheet live on every load or Refresh: a new submission
  shows up straight away, with nothing to rebuild.

- Automatic sorting of the Swahili free text (baridi/joto/upepo, negations such
  as "hakuna joto") is rough, and the page says so. The words are always shown.
- After changing `app.js` or `style.css`, bump the `?v=` on the script/link tags (currently v=10)
  in both `index.html` files so browsers fetch the new copy.
- `noindex` on every page, and `/results/` is disallowed in `robots.txt`.
