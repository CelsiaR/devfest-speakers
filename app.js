/* DevFest Madurai 2026 · Speaker Thank-You Platform
   React 18 (UMD) + htm — no build step. Routes:
     #/s/<speakerId>  speaker page (photos → post → feedback)
     #/admin          organizer dashboard
*/
const { useState, useEffect, useRef, useMemo, useCallback } = React;
const html = htm.bind(React.createElement);
const C = window.CONFIG, SPEAKERS = window.SPEAKERS || [];
const SB = C.SUPABASE_URL && C.SUPABASE_ANON_KEY ? { url: C.SUPABASE_URL.replace(/\/$/, ""), key: C.SUPABASE_ANON_KEY } : null;
const DEMO = !SB && !C.API_URL;
const byId = Object.fromEntries(SPEAKERS.map(s => [s.id, s]));
const first = n => n.split(" ")[0];
const GDG_LOGO = "assets/gdg-madurai-logo.png";

/* ---------------- API (Google Apps Script, or local demo) ---------------- */
const LS = "dfm2026_demo_rows";
const lsGet = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

/* Supabase (free): REST insert-only for speakers, passcode-protected RPC for admin */
// Works with both legacy "anon" JWT keys and new "sb_publishable_…" keys (which must not be sent as Bearer).
const sbH = (extra = {}) => ({ apikey: SB.key, ...(SB.key.startsWith("eyJ") ? { Authorization: `Bearer ${SB.key}` } : {}), ...extra });
const SUPA = {
  async insert(table, obj) {
    const r = await fetch(`${SB.url}/rest/v1/${table}`, { method: "POST", headers: sbH({ "Content-Type": "application/json", Prefer: "return=minimal" }), body: JSON.stringify(obj), keepalive: table === "devfest_events" });
    if (!r.ok) throw new Error(await r.text());
  },
  async upload(blob, name) {
    const ext = (name.split(".").pop() || "webm").toLowerCase();
    const path = `${crypto.randomUUID ? crypto.randomUUID() : Date.now() + "-" + Math.random().toString(36).slice(2)}.${ext}`;
    const r = await fetch(`${SB.url}/storage/v1/object/devfest-videos/${path}`, { method: "POST", headers: sbH({ "Content-Type": (blob.type || "video/webm").split(";")[0], "x-upsert": "false" }), body: blob });
    if (!r.ok) throw new Error(await r.text());
    return path;
  },
  async send(row) {
    let videoPath = null;
    if (row.videoBlob) videoPath = await SUPA.upload(row.videoBlob, row.video.name);
    const { speakerId, speakerName, overall, care, again, comment, improve, consent } = row;
    await SUPA.insert("devfest_feedback", { speakerId, speakerName, overall, care, again, comment, improve, consent, videoPath });
    return { ok: true };
  },
  async del(pass, id) {
    const r = await fetch(`${SB.url}/rest/v1/rpc/devfest_admin_delete`, { method: "POST", headers: sbH({ "Content-Type": "application/json" }), body: JSON.stringify({ p_pass: pass, p_id: id }) });
    return r.json();
  },
  async list(pass) {
    const r = await fetch(`${SB.url}/rest/v1/rpc/devfest_admin_list`, { method: "POST", headers: sbH({ "Content-Type": "application/json" }), body: JSON.stringify({ p_pass: pass }) });
    const d = await r.json();
    if (d && d.ok) d.feedback = (d.feedback || []).map(f => ({ ...f, videoUrl: f.videoPath ? `${SB.url}/storage/v1/object/public/devfest-videos/${f.videoPath}` : "" }));
    return d;
  }
};

const API = {
  async send(row) {
    row = { ...row, ts: new Date().toISOString() };
    if (SB) return SUPA.send(row);
    if (row.videoBlob) { row.video.data = await blobToB64(row.videoBlob); }
    delete row.videoBlob;
    if (DEMO) {
      const r = { ...row }; if (r.video) r.video = { name: r.video.name, demo: true };
      lsSet(LS, [...lsGet(LS, []), r]);
      await new Promise(res => setTimeout(res, 500));
      return { ok: true };
    }
    const res = await fetch(C.API_URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(row) });
    return res.json();
  },
  track(speakerId, event, extra = {}) {
    const row = { type: "event", speakerId, event, ...extra, ts: new Date().toISOString() };
    if (SB) return SUPA.insert("devfest_events", { speakerId, event, channel: extra.channel || null, count: extra.count || null }).catch(() => {});
    if (DEMO) return lsSet(LS, [...lsGet(LS, []), row]);
    fetch(C.API_URL, { method: "POST", mode: "no-cors", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(row), keepalive: true }).catch(() => {});
  },
  async list(key) {
    if (SB) return SUPA.list(key);
    if (DEMO) {
      const rows = lsGet(LS, []);
      return { ok: true, feedback: rows.filter(r => r.type === "feedback"), events: rows.filter(r => r.type === "event") };
    }
    const res = await fetch(`${C.API_URL}?action=list&key=${encodeURIComponent(key)}`);
    return res.json();
  }
};

/* ---------------- helpers ---------------- */
function useToast() {
  const [msg, setMsg] = useState(null);
  const t = useRef();
  const show = useCallback(m => { setMsg(m); clearTimeout(t.current); t.current = setTimeout(() => setMsg(null), 2600); }, []);
  const el = msg ? html`<div class="toast" role="status">${msg}</div>` : null;
  return [el, show];
}
async function copy(text) {
  try { await navigator.clipboard.writeText(text); return true; }
  catch { const ta = document.createElement("textarea"); ta.value = text; document.body.appendChild(ta); ta.select(); document.execCommand("copy"); ta.remove(); return true; }
}
function download(blob, name) {
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
const blobToB64 = b => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(",")[1]); r.onerror = rej; r.readAsDataURL(b); });
const tags = () => C.HASHTAGS.join(" ");
const bySlug = Object.fromEntries(SPEAKERS.map(s => [s.slug, s]));
const speakerLink = id => `${location.origin}/${(byId[id] && byId[id].slug) || id}`;

function captions(s) {
  const panel = s.topic === "Panel Discussion";
  const t = s.topic && !panel ? ` on "${s.topic}"` : panel ? " as a panelist" : "";
  const tagLine = "@GDG Madurai @GDG Cloud Madurai";
  // Organisers tagged inside the caption (a speaker who is also an organiser isn't tagged in their own post)
  const self = s.name.toLowerCase().replace(/\s+/g, "");
  const orgs = (C.ORGANIZERS || []).filter(o => !self.startsWith(o.toLowerCase().replace(/\s+/g, "").slice(0, 6))).map(o => "@" + o).join(" ");
  const thanks = orgs ? `\n\n${orgs}` : "";
  const thanksTa = thanks;
  return [
    { k: "Grateful", text: `It was a privilege to speak${t} at DevFest Madurai 2026.\n\nThank you ${tagLine} for the warm welcome and a wonderfully organised event, and to every attendee for the thoughtful questions and energy.${thanks}\n\n${tags()}` },
    { k: "Short", text: `Madurai was a wonderful host. Glad to have spoken${t} at DevFest Madurai 2026, organised by ${tagLine}.${thanks}\n\n${tags()}` },
    { k: "Community", text: `Sharing knowledge is the best way to learn. I truly enjoyed ${t ? `speaking${t}` : "sharing my experience"} with the developer community at DevFest Madurai 2026.\n\nThank you ${tagLine} for having me, and for building such a vibrant community.${thanks}\n\n${tags()}` },
    { k: "தமிழ்", text: `மதுரை DevFest 2026-ல் பேசியது மிகுந்த மகிழ்ச்சி. அன்பான வரவேற்புக்கும் சிறப்பான ஏற்பாட்டிற்கும் ${tagLine} குழுவினருக்கு நன்றி.${thanksTa}\n\n${tags()}` }
  ];
}

/* ---------------- Shared UI ---------------- */
function TopBar({ right }) {
  return html`<div class="top">
    <a class="brand" href=${C.SITE} target="_blank" rel="noopener"><img src=${GDG_LOGO} alt="Google Developer Groups Madurai" /></a>
    ${right || html`<span class="tag">SPEAKER KIT</span>`}
  </div>`;
}
function Stars({ value, onChange, label }) {
  return html`<div class="stars" role="radiogroup" aria-label=${label}>
    ${[1, 2, 3, 4, 5].map(n => html`<button type="button" key=${n} class=${"star" + (n <= value ? " on" : "")} aria-label=${n + " star"} aria-checked=${n === value} role="radio" onClick=${() => onChange(n)}>★</button>`)}
  </div>`;
}
const Step = ({ n, color, title, note }) => html`<div class="step"><span class="n" style=${{ background: color }}>${n}</span><h2>${title}</h2>${note && html`<small>${note}</small>`}</div>`;

/* ---------------- Speaker page ---------------- */
function SpeakerPage({ s }) {
  const [toast, show] = useToast();
  const [sel, setSel] = useState(() => { const ev = s.photos.filter(p => !/^photos\/d[12]-/.test(p)); return (ev.length ? ev : s.photos).slice(0, 5); });
  const [zoom, setZoom] = useState(null);
  const caps = useMemo(() => captions(s), [s]);
  const [capIdx, setCapIdx] = useState(0);
  const [caption, setCaption] = useState(caps[0].text);
  const filesRef = useRef({});
  const canShareFiles = typeof navigator.canShare === "function";

  useEffect(() => { document.title = `Thank you, ${first(s.name)}! · DevFest Madurai 2026`; API.track(s.id, "view"); }, [s.id]);
  // Pre-fetch selected photos as Files so the native share sheet opens instantly (keeps the user gesture alive on iOS).
  useEffect(() => {
    sel.forEach((src, i) => {
      if (filesRef.current[src]) return;
      fetch(src).then(r => r.blob()).then(b => { filesRef.current[src] = new File([b], `DevFestMadurai2026-${first(s.name)}-${s.photos.indexOf(src) + 1}.jpg`, { type: "image/jpeg" }); }).catch(() => {});
    });
  }, [sel]);

  const toggle = src => setSel(p => (p.includes(src) ? p.filter(x => x !== src) : [...p, src]));
  const files = () => sel.map(src => filesRef.current[src]).filter(Boolean);

  async function shareNative() {
    const f = files();
    if (!f.length) return show("Pick at least one photo");
    await copy(caption);
    if (canShareFiles && navigator.canShare({ files: f })) {
      try { await navigator.share({ files: f, text: caption, title: "DevFest Madurai 2026" }); API.track(s.id, "share", { channel: "native", count: f.length }); }
      catch (e) { if (e.name !== "AbortError") show("Sharing failed — try Download instead"); }
    } else {
      f.forEach(x => download(x, x.name));
      API.track(s.id, "download", { count: f.length });
      show("Photos downloaded. Caption copied.");
    }
  }
  function downloadSel() {
    const f = files(); if (!f.length) return show("Pick at least one photo");
    f.forEach(x => download(x, x.name)); API.track(s.id, "download", { count: f.length }); show(`${f.length} photo${f.length > 1 ? "s" : ""} downloaded`);
  }
  async function openOut(channel, url) {
    await copy(caption); API.track(s.id, "share", { channel, count: sel.length });
    show("Caption copied — attach your downloaded photos"); window.open(url, "_blank", "noopener");
  }
  const enc = encodeURIComponent;

  return html`<div class="wrap spage">
    ${DEMO && html`<div class="banner">Preview mode — responses are saved in this browser only until the backend URL is added.</div>`}
    <${TopBar} />
    <section class="hero">
      <div class="avatar"><img src=${s.headshot || s.photos[0]} alt=${s.name} /></div>
      <h1>Thank you,<br/><span class="spk">${first(s.name)}!</span></h1>
      ${s.title && html`<p class="role">${s.title}</p>`}
      <p class="lead">Madurai was so happy to have you.</p>
      <p>Thank you for sharing your knowledge and time with our community at DevFest Madurai 2026. Here are some of our favourite moments from your session.</p>
      ${s.topic && html`<p class="topic">${s.topic === "Panel Discussion" ? "Panel Discussion" : `“${s.topic}”`}</p>`}
      <div class="meta"><span>DevFest Madurai 2026</span><span>18 & 19 December 2026</span></div>
    </section>

    <section class="card">
      <${Step} n="1" color="var(--blue)" title="Pick your photos" note=${`${sel.length}/${s.photos.length} selected`} />
      <div class="grid">
        ${s.photos.map((src, i) => html`<div key=${src} class=${"ph" + (sel.includes(src) ? " on" : "")} role="button" tabindex="0" aria-pressed=${sel.includes(src)} onClick=${() => toggle(src)} onKeyDown=${e => e.key === "Enter" && toggle(src)}>
          <img src=${src} alt=${`${s.name} photo ${i + 1}`} loading="lazy" />
          <span class="chk">${sel.includes(src) ? "✓" : ""}</span>
          <button class="zoom" onClick=${e => { e.stopPropagation(); setZoom(src); }}>View</button>
        </div>`)}
      </div>
      <div class="btns">
        <button class="btn ghost" onClick=${downloadSel}>Download selected</button>
        ${(s.album || C.ALBUM_URL) && html`<a class="btn ghost" href=${s.album || C.ALBUM_URL} target="_blank" rel="noopener" onClick=${() => API.track(s.id, "album")}>View full album</a>`}
      </div>
    </section>

    <${Feedback} s=${s} show=${show} />

    <section class="card">
      <${Step} n="3" color="var(--red)" title="Write your post" />
      <div class="chips">${caps.map((c, i) => html`<button key=${c.k} class=${"chip" + (i === capIdx ? " on" : "")} onClick=${() => { setCapIdx(i); setCaption(c.text); }}>${c.k}</button>`)}</div>
      <textarea rows="9" value=${caption} onInput=${e => setCaption(e.target.value)} aria-label="Post caption"></textarea>
    </section>

    <section class="card">
      <${Step} n="4" color="var(--yellow)" title="Share it" />
      <div class="btns">
        <button class="btn primary" onClick=${shareNative}>Share ${sel.length || ""} photo${sel.length === 1 ? "" : "s"} + caption</button>
      </div>
      <div class="btns">
        <button class="btn li" onClick=${() => openOut("linkedin", `https://www.linkedin.com/feed/?shareActive=true&text=${enc(caption)}`)}>LinkedIn</button>
        <button class="btn wa" onClick=${() => openOut("whatsapp", `https://wa.me/?text=${enc(caption)}`)}>WhatsApp</button>
        <button class="btn x" onClick=${() => openOut("x", `https://x.com/intent/post?text=${enc(caption.slice(0, 270))}`)}>X</button>
        <button class="btn ghost" onClick=${async () => { await copy(caption); API.track(s.id, "copy"); show("Caption copied"); }}>Copy caption</button>
      </div>
      <div class="hint">On your phone, <b>Share</b> opens WhatsApp Status, Instagram, LinkedIn and more with your photos attached. The caption is copied too — just paste.</div>
    </section>

    <div class="foot">
      With gratitude from ${C.ORG}<br/>
      <a href=${C.SITE} target="_blank" rel="noopener">devfest.hoston.app</a> · ${C.LINKEDIN_URL ? html`<a href=${C.LINKEDIN_URL} target="_blank" rel="noopener">LinkedIn</a>` : ""} · <a href="https://instagram.com/gdgmadurai" target="_blank" rel="noopener">Instagram</a> · <a href="https://x.com/gdgmadurai" target="_blank" rel="noopener">X</a>
    </div>
    ${zoom && html`<div class="lightbox" onClick=${() => setZoom(null)}><img src=${zoom} alt="" /></div>`}
    ${toast}
  </div>`;
}

/* ---------------- Feedback (stars + text + optional video) ---------------- */
function Feedback({ s, show }) {
  const doneKey = "dfm2026_done_" + s.id;
  const [done, setDone] = useState(() => lsGet(doneKey, false));
  const [overall, setOverall] = useState(0);
  const [care, setCare] = useState(0);
  const [again, setAgain] = useState("");
  const [comment, setComment] = useState("");
  const [improve, setImprove] = useState("");
  const [consent, setConsent] = useState(true);
  const [video, setVideo] = useState(null); // {blob, url, name}
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (!overall) return show("Please select a star rating");
    if (!comment.trim()) { show("Please share a few words about your experience"); const el = document.getElementById("fb-comment"); if (el) { el.focus(); el.scrollIntoView({ block: "center", behavior: "smooth" }); } return; }
    setBusy(true);
    try {
      const v = video ? { name: video.name, mime: video.blob.type || "video/webm" } : null;
      const r = await API.send({ type: "feedback", speakerId: s.id, speakerName: s.name, overall, care, again, comment, improve, consent, video: v, videoBlob: video ? video.blob : null });
      if (!r || r.ok === false) throw new Error(r && r.error || "Failed");
      lsSet(doneKey, true); setDone(true);
    } catch (e) { show("Couldn't send — please try again"); console.error(e); }
    setBusy(false);
  }

  if (done) return html`<section class="card done">
    <h2>Thank you, ${first(s.name)}.</h2>
    <p class="hint" style=${{ fontSize: "15px" }}>Your feedback is with the GDG Madurai team. Hope to see you on stage again.</p>
    <button class="btn ghost" onClick=${() => { lsSet(doneKey, false); setDone(false); }}>Send more feedback</button>
  </section>`;

  return html`<section class="card">
    <${Step} n="2" color="var(--green)" title="How was it for you?" note="~30 sec" />
    <div class="q">Your overall experience as a speaker</div>
    <${Stars} value=${overall} onChange=${setOverall} label="Overall experience" />
    <div class="q">How well were you looked after? (coordination, hospitality, AV)</div>
    <${Stars} value=${care} onChange=${setCare} label="Hospitality" />
    <div class="q">Would you speak at a GDG Madurai event again?</div>
    <div class="seg">${["Absolutely", "Maybe", "Not right now"].map(o => html`<button key=${o} class=${"chip" + (again === o ? " on" : "")} onClick=${() => setAgain(o)}>${o}</button>`)}</div>
    <div class="q">Tell us about your experience</div>
    <textarea id="fb-comment" rows="3" placeholder="What did you enjoy? A moment that stood out?" value=${comment} onInput=${e => setComment(e.target.value)}></textarea>
    <div class="q">One thing we could do better</div>
    <textarea rows="2" placeholder="Your suggestions help us make the next DevFest better." value=${improve} onInput=${e => setImprove(e.target.value)}></textarea>
    <div class="q">You can also record a short video message <span class="hint">(up to 60 seconds)</span></div>
    <${Recorder} video=${video} setVideo=${setVideo} show=${show} />
    <label class="check"><input type="checkbox" checked=${consent} onChange=${e => setConsent(e.target.checked)} /> GDG Madurai may share my feedback/video as a testimonial on its social channels.</label>
    <div class="btns"><button class="btn primary" disabled=${busy} onClick=${submit}>${busy ? (video ? "Uploading video…" : "Sending…") : "Send feedback"}</button></div>
  </section>`;
}

function Recorder({ video, setVideo, show }) {
  const [state, setState] = useState("idle"); // idle | live | rec
  const [secs, setSecs] = useState(0);
  const liveRef = useRef(), streamRef = useRef(), recRef = useRef(), chunks = useRef([]), timer = useRef(), fileRef = useRef();
  const MAX = 60;
  const supported = !!(navigator.mediaDevices && window.MediaRecorder);

  const stopStream = () => {
    streamRef.current && streamRef.current.getTracks().forEach(t => t.stop()); streamRef.current = null;
    if (liveRef.current) liveRef.current.srcObject = null; // detach dead camera stream so it can't cover the playback
  };
  useEffect(() => () => { stopStream(); clearInterval(timer.current); }, []);

  async function openCam() {
    try {
      const st = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 720 }, height: { ideal: 720 } }, audio: true });
      streamRef.current = st; setState("live");
      setTimeout(() => { if (liveRef.current) { liveRef.current.srcObject = st; liveRef.current.play().catch(() => {}); } }, 0);
    } catch { show("Camera blocked — you can upload a video instead"); }
  }
  function start() {
    // Safari/iPhone records MP4; Chrome/Android records WebM (its MP4 output can play back black on some phones).
    const isSafari = /^((?!chrome|android|crios|fxios).)*safari/i.test(navigator.userAgent);
    const types = isSafari ? ["video/mp4", "video/webm"] : ["video/webm;codecs=vp8,opus", "video/webm", "video/mp4"];
    const mimeType = types.find(t => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t)) || "";
    const rec = new MediaRecorder(streamRef.current, { ...(mimeType && { mimeType }), videoBitsPerSecond: 900000 });
    chunks.current = [];
    rec.ondataavailable = e => e.data.size && chunks.current.push(e.data);
    rec.onstop = () => {
      const type = rec.mimeType || mimeType || "video/webm";
      const blob = new Blob(chunks.current, { type });
      const ext = type.includes("mp4") ? "mp4" : "webm";
      setVideo({ blob, url: URL.createObjectURL(blob), name: `feedback.${ext}` });
      stopStream(); setState("idle"); clearInterval(timer.current);
    };
    recRef.current = rec; rec.start(500); setSecs(0); setState("rec");
    timer.current = setInterval(() => setSecs(x => { if (x + 1 >= MAX) rec.state === "recording" && rec.stop(); return x + 1; }), 1000);
  }
  const stop = () => recRef.current && recRef.current.state === "recording" && recRef.current.stop();
  function pick(e) {
    const f = e.target.files[0]; if (!f) return;
    if (f.size > 30 * 1024 * 1024) return show("That video is over 30 MB — please trim it");
    setVideo({ blob: f, url: URL.createObjectURL(f), name: f.name });
  }

  if (video) return html`<div class="rec"><video key=${"play-" + video.url} src=${video.url + "#t=0.1"} controls playsinline preload="metadata"></video>
    <div class="btns" style=${{ marginTop: 0 }}><button class="btn ghost" onClick=${() => setVideo(null)}>Remove / retake</button><span class="hint">${(video.blob.size / 1048576).toFixed(1)} MB</span></div></div>`;
  if (state !== "idle") return html`<div class="rec"><video key="live-camera" ref=${liveRef} muted playsinline autoplay style=${{ transform: "scaleX(-1)" }}></video>
    <div class="btns" style=${{ marginTop: 0 }}>
      ${state === "live" ? html`<button class="btn" style=${{ background: "var(--red)" }} onClick=${start}>Start recording</button><button class="btn ghost" onClick=${() => { stopStream(); setState("idle"); }}>Cancel</button>`
        : html`<button class="btn" onClick=${stop}><span class="recdot"></span> Stop · ${secs}s / ${MAX}s</button>`}
    </div></div>`;
  return html`<div class="btns" style=${{ marginTop: 0 }}>
    ${supported && html`<button class="btn ghost" onClick=${openCam}>Record now</button>`}
    <button class="btn ghost" onClick=${() => fileRef.current.click()}>Upload a video</button>
    <input ref=${fileRef} type="file" accept="video/*" hidden onChange=${pick} />
  </div>`;
}

/* ---------------- Admin dashboard ---------------- */
function Admin() {
  // Secret admin link: #/admin/<key>. The key is remembered on this device and removed from the address bar.
  const [key, setKey] = useState(() => {
    const m = location.hash.match(/^#\/admin\/([\w-]{10,})/) || location.pathname.match(/^\/admin\/([\w-]{10,})/);
    if (m) { try { localStorage.setItem("dfm_admin_key", m[1]); } catch {} history.replaceState(null, "", "/admin"); return m[1]; }
    try { return localStorage.getItem("dfm_admin_key") || ""; } catch { return ""; }
  });
  const [authed, setAuthed] = useState(false);
  const [data, setData] = useState(null);
  const [err, setErr] = useState("");
  const [tab, setTab] = useState("speakers");
  const [q, setQ] = useState("");
  const [toast, show] = useToast();

  const load = useCallback(async k => {
    setErr("");
    try {
      const r = await API.list(k);
      if (!r.ok) throw new Error(r.error || "This admin link is not valid");
      setData(r); setAuthed(true);
    } catch (e) { setErr(e.message || "Couldn't load"); setAuthed(false); }
  }, []);
  useEffect(() => { document.title = "Admin · DevFest Madurai Speaker Kit"; if (key) load(key); }, []);
  useEffect(() => { if (!authed) return; const t = setInterval(() => load(key), 30000); return () => clearInterval(t); }, [authed, key]);

  if (!authed) return html`<div class="wrap"><div class="login card"><img src=${GDG_LOGO} style=${{ height: "34px" }} alt="" /><h2>Organizer dashboard</h2>
    <p class="hint">${!key ? "Please open the dashboard using the private admin link shared with the organising team." : err ? err + ". Please use the latest admin link from the organising team." : "Loading…"}</p>
    ${key && err && html`<div class="btns" style=${{ justifyContent: "center" }}><button class="btn primary" onClick=${() => load(key)}>Try again</button></div>`}</div></div>`;

  const fb = data.feedback || [], ev = data.events || [];
  const stats = Object.fromEntries(SPEAKERS.map(s => [s.id, { views: 0, shares: 0, downloads: 0, first: null, channels: new Set(), fb: [] }]));
  ev.forEach(e => { const st = stats[e.speakerId]; if (!st) return;
    if (e.event === "view") { st.views++; if (!st.first || e.ts < st.first) st.first = e.ts; }
    if (e.event === "share") { st.shares++; e.channel && st.channels.add(e.channel); }
    if (e.event === "download") st.downloads++; });
  fb.forEach(f => stats[f.speakerId] && stats[f.speakerId].fb.push(f));
  const opened = SPEAKERS.filter(s => stats[s.id].views).length;
  const shared = SPEAKERS.filter(s => stats[s.id].shares || stats[s.id].downloads).length;
  const responded = SPEAKERS.filter(s => stats[s.id].fb.length).length;
  const ratings = fb.map(f => +f.overall).filter(Boolean);
  const avg = ratings.length ? (ratings.reduce((a, b) => a + b, 0) / ratings.length).toFixed(1) : "–";
  const cares = fb.map(f => +f.care).filter(Boolean);
  const avgCare = cares.length ? (cares.reduce((a, b) => a + b, 0) / cares.length).toFixed(1) : "–";
  const videos = fb.filter(f => f.videoUrl || (f.video && f.video.name)).length;

  const status = st => st.fb.length ? html`<span class="pill p-ok">Feedback ✓</span>` : st.shares || st.downloads ? html`<span class="pill p-mid">Shared</span>` : st.views ? html`<span class="pill p-mid">Opened</span>` : html`<span class="pill p-no">Not opened</span>`;
  const msg = s => `Respected Sir/Ma'am,\n\nGreetings from GDG Madurai & GDG Cloud Madurai!\n\nThank you for being a speaker at DevFest Madurai 2026${s.topic === "Panel Discussion" ? " and for being a part of the panel discussion" : s.topic ? ` and for your insightful session on "${s.topic}"` : ""}. Your session added great value to our community, and we sincerely appreciate your time and contribution.\n\nWe have selected your best photographs from the event. You may view, download and share them using your personal link below:\n${speakerLink(s.id)}\n\nOn the same page, we kindly request you to share your feedback about your experience as a speaker. It takes less than a minute, and your inputs will help us make our future events even better.\n\nWe would also be grateful if you could share your photos on LinkedIn or Instagram and tag GDG Madurai.\n\nWarm regards,\nTeam GDG Madurai & GDG Cloud Madurai`;
  const list = SPEAKERS.filter(s => (s.name + s.title).toLowerCase().includes(q.toLowerCase()));

  async function removeFb(f) {
    if (!confirm(`Delete this response from ${f.speakerName || "speaker"}? This cannot be undone.`)) return;
    try { const r = await SUPA.del(key, f.id); if (!r.ok) throw new Error(r.error); show("Response deleted"); load(key); }
    catch (e) { show("Couldn't delete: " + (e.message || e)); }
  }
  function exportCsv() {
    const head = ["speaker", "title", "days", "link", "views", "shares", "downloads", "first_opened", "overall", "care", "speak_again", "comment", "improve", "testimonial_ok", "video", "submitted_at"];
    const esc = v => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const rows = SPEAKERS.flatMap(s => { const st = stats[s.id]; const base = [s.name, s.title, s.days.join("+"), speakerLink(s.id), st.views, st.shares, st.downloads, st.first || ""];
      return st.fb.length ? st.fb.map(f => [...base, f.overall, f.care, f.again, f.comment, f.improve, f.consent, f.videoUrl || "", f.ts]) : [[...base, "", "", "", "", "", "", "", ""]]; });
    download(new Blob([[head, ...rows].map(r => r.map(esc).join(",")).join("\n")], { type: "text/csv" }), "devfest-madurai-2026-speaker-feedback.csv");
  }
  const st = n => "★".repeat(+n || 0) + "☆".repeat(5 - (+n || 0));

  return html`<div class="wrap wide">
    ${DEMO && html`<div class="banner">Demo mode — showing responses saved in this browser. Add the Apps Script URL in config.js to go live.</div>`}
    <${TopBar} right=${html`<div style=${{ display: "flex", gap: "8px" }}><button class="mini" onClick=${() => load(key)}>↻ Refresh</button><button class="mini" onClick=${exportCsv}>⬇ CSV</button></div>`} />
    <h1 style=${{ margin: "0", fontSize: "34px", letterSpacing: "-.02em" }}>Speaker follow-up</h1>
    <p class="hint" style=${{ fontSize: "15px" }}>Photos shared, posts made and feedback received, per speaker. Auto-refreshes every 30s.</p>
    <div class="kpis">
      <div class="kpi"><div class="v">${SPEAKERS.length}</div><div class="l">SPEAKERS</div></div>
      <div class="kpi"><div class="v">${opened}<span style=${{ fontSize: "18px", color: "var(--ink2)" }}>/${SPEAKERS.length}</span></div><div class="l">OPENED THEIR PAGE</div></div>
      <div class="kpi"><div class="v">${shared}</div><div class="l">SHARED / DOWNLOADED</div></div>
      <div class="kpi"><div class="v">${responded}</div><div class="l">GAVE FEEDBACK</div></div>
      <div class="kpi"><div class="v" style=${{ color: "#b07d00" }}>${avg}★</div><div class="l">AVG EXPERIENCE</div></div>
      <div class="kpi"><div class="v" style=${{ color: "#b07d00" }}>${avgCare}★</div><div class="l">AVG HOSPITALITY</div></div>
      <div class="kpi"><div class="v">${videos}</div><div class="l">VIDEO TESTIMONIALS</div></div>
    </div>
    <div class="tabs">
      ${[["speakers", "Speakers & links"], ["responses", `Responses (${fb.length})`]].map(([k, l]) => html`<button key=${k} class=${"chip" + (tab === k ? " on" : "")} onClick=${() => setTab(k)}>${l}</button>`)}
    </div>
    ${tab === "speakers" ? html`
      <div class="filters"><input type="text" placeholder="Search speakers…" value=${q} onInput=${e => setQ(e.target.value)} /></div>
      <div class="tablewrap"><table>
        <thead><tr><th>Speaker</th><th>Status</th><th>Views</th><th>Shares</th><th>Rating</th><th>Send</th></tr></thead>
        <tbody>${list.map(s => { const x = stats[s.id]; const last = x.fb[x.fb.length - 1]; return html`<tr key=${s.id}>
          <td><img class="av" src=${s.photos[0]} alt="" /><b>${s.name}</b><div class="hint" style=${{ marginTop: "2px", marginLeft: "44px" }}>${s.title || "—"}</div></td>
          <td>${status(x)}${x.first && html`<div class="hint">first opened ${new Date(x.first).toLocaleString()}</div>`}</td>
          <td>${x.views}</td>
          <td>${x.shares + x.downloads}${x.channels.size ? html`<div class="hint">${[...x.channels].join(", ")}</div>` : ""}</td>
          <td style=${{ color: "#b07d00", whiteSpace: "nowrap" }}>${last ? st(last.overall) : "—"}</td>
          <td style=${{ whiteSpace: "nowrap" }}>
            <button class="mini" onClick=${async () => { await copy(speakerLink(s.id)); show("Link copied"); }}>🔗 Link</button>
            <button class="mini" onClick=${async () => { await copy(msg(s)); show("Message copied — paste in WhatsApp/email"); }}>💬 Message</button>
            <a class="mini" style=${{ textDecoration: "none", color: "inherit" }} href=${`https://wa.me/?text=${encodeURIComponent(msg(s))}`} target="_blank" rel="noopener">WhatsApp</a>
            <a class="mini" style=${{ textDecoration: "none", color: "inherit" }} href=${"/" + s.slug} target="_blank">Open ↗</a>
          </td></tr>`; })}</tbody>
      </table></div>` : html`
      <div class="feed">
        ${fb.length === 0 && html`<div class="card hint" style=${{ textAlign: "center" }}>No feedback yet. Send speakers their links from the “Speakers & links” tab.</div>`}
        ${[...fb].reverse().map((f, i) => { const s = byId[f.speakerId] || { name: f.speakerName, photos: [""] }; return html`<div class="fb" key=${i}>
          <div class="h"><img src=${s.photos[0]} alt="" /><b>${s.name}</b><span style=${{ color: "#b07d00" }}>${st(f.overall)}</span>
            ${f.care ? html`<span class="hint">hospitality ${f.care}/5</span>` : ""}
            ${f.again && html`<span class=${"pill " + (f.again === "Absolutely" ? "p-ok" : "p-mid")}>Again: ${f.again}</span>`}
            ${String(f.consent) === "true" && html`<span class="pill p-ok">Testimonial OK</span>`}
            <span class="hint" style=${{ marginLeft: "auto" }}>${new Date(f.ts).toLocaleString()}</span>${SB && f.id ? html`<button class="mini del" onClick=${() => removeFb(f)}>Delete</button>` : ""}</div>
          ${f.comment && html`<q>${f.comment}</q>`}
          ${f.improve && html`<div class="hint" style=${{ marginTop: "8px", fontSize: "14px" }}><b>Improve:</b> ${f.improve}</div>`}
          ${f.videoUrl ? html`<div class="btns"><a class="btn ghost" href=${f.videoUrl} target="_blank" rel="noopener">▶ Watch video</a></div>` : f.video && f.video.demo ? html`<div class="hint">🎥 Video attached (demo — not uploaded)</div>` : ""}
        </div>`; })}
      </div>`}
    ${toast}
  </div>`;
}

/* ---------------- Landing / router ---------------- */
function Landing() {
  return html`<div class="wrap spage"><${TopBar} />
    <section class="hero"><h1>Thank you,<br/><span class="spk">Speakers.</span></h1>
    <p>This is the DevFest Madurai 2026 speaker kit. Please open the personal link the GDG Madurai team sent you to get your photos and share your feedback.</p></section>
    <div class="foot"><a href=${C.SITE}>devfest.hoston.app</a></div></div>`;
}
function App() {
  // Routes: /<slug> (speaker), /admin or /admin/<key> (dashboard). Old #/s/<id> and #/admin links still work.
  const [loc, setLoc] = useState(location.pathname + location.hash);
  useEffect(() => { const f = () => { setLoc(location.pathname + location.hash); window.scrollTo(0, 0); }; addEventListener("hashchange", f); addEventListener("popstate", f); return () => { removeEventListener("hashchange", f); removeEventListener("popstate", f); }; }, []);
  const hash = location.hash, path = decodeURIComponent(location.pathname).replace(/\/+$/, "").toLowerCase();
  const old = hash.match(/^#\/s\/([\w-]+)/);
  const s = old ? byId[old[1]] : bySlug[path.slice(1)];
  if (s) return html`<${SpeakerPage} s=${s} key=${s.id} />`;
  if (hash.startsWith("#/admin") || path === "/admin" || path.startsWith("/admin/")) return html`<${Admin} />`;
  return html`<${Landing} />`;
}
ReactDOM.createRoot(document.getElementById("root")).render(html`<${App} />`);
