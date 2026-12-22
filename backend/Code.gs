/**
 * DevFest Madurai 2026 · Speaker Thank-You Platform — backend
 * Google Apps Script bound to a Google Sheet. Stores feedback + activity,
 * saves video testimonials to a Drive folder, and serves the admin dashboard.
 *
 * Setup (≈3 min):
 *  1. Create a Google Sheet → Extensions → Apps Script → paste this file.
 *  2. Change ADMIN_KEY below, then Run ▶ `setup` once (approve permissions).
 *  3. Deploy → New deployment → Web app → Execute as: Me, Who has access: Anyone → Deploy.
 *  4. Copy the Web app URL into config.js → API_URL.
 */
const ADMIN_KEY = "change-me-devfest2026";
const VIDEO_FOLDER = "DevFest Madurai 2026 · Speaker Videos";

const FB_HEAD = ["ts", "speakerId", "speakerName", "overall", "care", "again", "comment", "improve", "consent", "videoUrl"];
const EV_HEAD = ["ts", "speakerId", "event", "channel", "count"];

function setup() {
  const ss = SpreadsheetApp.getActive();
  [["Feedback", FB_HEAD], ["Events", EV_HEAD]].forEach(([n, h]) => {
    const sh = ss.getSheetByName(n) || ss.insertSheet(n);
    if (sh.getLastRow() === 0) { sh.appendRow(h); sh.setFrozenRows(1); sh.getRange(1, 1, 1, h.length).setFontWeight("bold"); }
  });
  folder_();
}

function folder_() {
  const it = DriveApp.getFoldersByName(VIDEO_FOLDER);
  return it.hasNext() ? it.next() : DriveApp.createFolder(VIDEO_FOLDER);
}
const out_ = o => ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
const clip_ = (v, n) => String(v == null ? "" : v).slice(0, n || 2000);

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    const d = JSON.parse(e.postData.contents);
    const ss = SpreadsheetApp.getActive();
    if (!/^[\w-]{1,80}$/.test(d.speakerId || "")) return out_({ ok: false, error: "bad speaker" });
    if (d.type === "event") {
      lock.waitLock(10000);
      ss.getSheetByName("Events").appendRow([new Date().toISOString(), d.speakerId, clip_(d.event, 30), clip_(d.channel, 30), Number(d.count) || ""]);
      return out_({ ok: true });
    }
    if (d.type === "feedback") {
      let videoUrl = "";
      if (d.video && d.video.data) {
        const ext = /mp4/.test(d.video.mime) ? "mp4" : /quicktime/.test(d.video.mime) ? "mov" : "webm";
        const blob = Utilities.newBlob(Utilities.base64Decode(d.video.data), d.video.mime, `${d.speakerName || d.speakerId} - ${new Date().toISOString().slice(0, 16)}.${ext}`);
        videoUrl = folder_().createFile(blob).getUrl();
      }
      lock.waitLock(10000);
      ss.getSheetByName("Feedback").appendRow([new Date().toISOString(), d.speakerId, clip_(d.speakerName, 100),
        Math.min(5, Number(d.overall) || 0), Math.min(5, Number(d.care) || 0), clip_(d.again, 30),
        clip_(d.comment), clip_(d.improve), !!d.consent, videoUrl]);
      return out_({ ok: true });
    }
    return out_({ ok: false, error: "unknown type" });
  } catch (err) {
    return out_({ ok: false, error: String(err) });
  } finally { try { lock.releaseLock(); } catch (_) {} }
}

function doGet(e) {
  const p = e.parameter || {};
  if (p.action !== "list") return out_({ ok: true, service: "devfest-speakers" });
  if (p.key !== ADMIN_KEY) return out_({ ok: false, error: "Wrong passcode" });
  const ss = SpreadsheetApp.getActive();
  const rows = n => { const v = ss.getSheetByName(n).getDataRange().getValues(); const h = v.shift(); return v.map(r => Object.fromEntries(h.map((k, i) => [k, r[i] instanceof Date ? r[i].toISOString() : r[i]]))); };
  return out_({ ok: true, feedback: rows("Feedback"), events: rows("Events") });
}
