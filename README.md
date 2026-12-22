# DevFest Madurai 2026 · Speaker Thank-You Kit

Each speaker gets a personal link that opens their best photos, already compressed. On the same page they pick photos, choose a caption and share in one tap, then leave a star rating, a comment or a short video. Organizers follow it all on a dashboard.

- **Speaker page:** `…/#/s/<speaker-id>`. The speaker picks photos, chooses a caption and shares. The phone's own share sheet opens WhatsApp Status, Instagram, LinkedIn and others, then the speaker gives feedback.
- **Admin dashboard:** `…/#/admin`. It shows who opened their page, who shared, ratings, comments and video testimonials. It also has copy-link, WhatsApp-message and CSV export buttons.

## Stack
| Part | Choice | Why |
|---|---|---|
| Frontend | React 18 + htm, loaded from a CDN (no build step) | Runs directly on GitHub Pages. You edit plain files with nothing to compile. |
| Hosting | GitHub Pages | Free, with HTTPS. Every push goes live. |
| Backend | **Supabase** (free), with Google Apps Script as an alternative | A database for feedback plus file storage for videos. A passcode-protected function feeds the dashboard. |
| Images | macOS `sips` (`tools/compress.sh`) | Shrinks 10–14 MB photos to about 300–800 KB each. |

**👉 New here? Follow [SETUP.md](SETUP.md). It's a click-by-click guide for non-developers.**

## Alternative backend: Google Apps Script (≈3 min)
1. Create a Google Sheet called "DevFest Speaker Feedback". Go to **Extensions → Apps Script**, then paste in [`backend/Code.gs`](backend/Code.gs).
2. Change `ADMIN_KEY` to your own passcode. Run the `setup` function once and approve the permissions it asks for.
3. Go to **Deploy → New deployment → Web app**. Set *Execute as*: **Me** and *Who has access*: **Anyone**, then click **Deploy**.
4. Paste the Web app URL into `config.js` as `API_URL`, then commit and push.

Until you do this, the site runs in **preview mode**, and responses stay in the browser where they were entered.

## Add event photos
1. Download the speaker folders from Drive. Each speaker should have their own folder.
2. Run `tools/compress.sh ~/Downloads/<that folder>`.
3. In `speakers.js`, put the 2–4 best photos **first** in each speaker's `photos` array. You can also add `album` with that speaker's Drive folder link.
4. Commit and push.

## Send links
Open `#/admin` and use the **💬 Message** or **WhatsApp** button next to each speaker. Don't change speaker `id`s once their links have gone out.
