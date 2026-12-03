# GF Tax

Every view, like, save, share, repost and new follow on [@callmebb97](https://www.instagram.com/callmebb97/) earns my girlfriend money. Live at https://letsdoitmywei.github.io/gf-tax/ (example with a viral week: `#demo`).

| Engagement | Rate |
| --- | --- |
| View | RM0.01 (every 100 views = RM1) |
| Like | RM1 |
| Save | RM2 |
| Share | RM2 |
| Repost | RM4 |
| New follow | RM6 |

Each week pays at most RM500 (`weeklyCap` in `data.json`). Anything over that rolls into the next week and is paid whenever a week has room under the cap. The RM115.80 warm-up bonus comes from the last couple reel and is paid on top of week 1, outside the cap.

## Weekly routine (every Friday)

Weeks run Friday to Thursday from 4 Dec 2026. `data.json` is the only file you edit.

1. In Instagram, open Professional dashboard → Insights → last 7 days. Fill in the current week's `counts`: `views`, `likes`, `saves`, `shares`, `reposts`. **Stories don't count.** The account-wide totals include Stories, so use the breakdown by content type and keep only reels and posts. If Insights shows the split only as percentages, take total × (100% − Stories %) and round down.
2. Set `followers` to the follower count shown on the profile. The page works out new follows as growth past the highest count so far, so lost followers who come back aren't paid twice.
3. Run `npm test`. A typo, such as `"72"` or a date like `11/12/2026`, fails here and names the field.
4. Pay the "Paying this week" amount by UOB transfer. Screen-record the transfer with the account number and her name blurred. Set the week's `paidOn` to the date, for example `"2026-12-11"`, and `bought` to `{ "en": "...", "zh": "..." }`.
5. Add the next week to `weeks`, with zero counts and the same `followers`. Commit and push. Pages updates in about a minute.

After you transfer the RM115.80 warm-up on camera, set `warmup.paidOn` to `"2026-12-04"`.

## Files

- `data.json`: the real numbers
- `tally.js`: the calculation, in sen so the totals never drift. Used by the page and by the tests.
- `app.js`, `index.html`: the page, with an EN / 中文 toggle and light and dark modes
- `demo.json`: example numbers for `#demo`
- `tools/artifact-preview.mjs`: builds a claude.ai Artifact preview of the page

Preview locally with `python -m http.server`, then open http://localhost:8000.
