// ---- DevFest Madurai 2026 · Speaker Thank-You Platform config ----
window.CONFIG = {
  // ---- Supabase (free backend) — see SETUP.md. Paste the two values from Supabase → Project Settings → API.
  SUPABASE_URL: "https://dgnrzjkdasxmtqqpcvce.supabase.co",
  SUPABASE_ANON_KEY: "sb_publishable_8-chyRanLnaLQDpOO9veqA_aQQebqGM",

  // Paste your Google Apps Script Web App URL here (see README → "Connect the backend").
  // Leave empty to run in DEMO mode (responses stay in this browser only).
  API_URL: "",

  EVENT: "DevFest Madurai 2026",
  ORG: "GDG Madurai & GDG Cloud Madurai",
  SITE: "https://devfest.hoston.app",
  // Full event album (Google Drive / Photos). Shown as "See the full album".
  ALBUM_URL: "https://drive.google.com/drive/folders/1MLBr7cRp6eb7HG2Cd-YwBbrTazNe4wWD",
  HASHTAGS: ["#DevFestMadurai2026", "#DevFest", "#GDGMadurai", "#GoogleDeveloperGroups"],
  // Official GDG Madurai LinkedIn page (shown in the footer). Leave "" to hide.
  LINKEDIN_URL: "",
  // Organisers speakers can tag in their posts
  ORGANIZERS: ["Senthil Kumar", "Aravindhan", "Kabilan Pandidurai", "Muthukarthikeyan", "Dhilip", "Celsia"],
  HANDLES: { linkedin: "GDG Madurai", x: "@gdgmadurai", instagram: "@gdgmadurai" },
  DAYS: {
    1: { label: "Day 1 · Women's Edition", date: "18 Dec 2026", venue: "Kalaignar Centenary Library, Madurai" },
    2: { label: "Day 2 · Main Event", date: "19 Dec 2026", venue: "MADITSSIA Hall, Madurai" }
  }
};
