#!/usr/bin/env python3
"""Sync each speaker's Drive "Best shots" folder to the site, then publish.

Usage:  python3 tools/sync_drive.py            # sync once, commit + push if anything changed
        python3 tools/sync_drive.py --dry-run  # only report what would change

Needs: macOS (uses `sips` to compress), the Drive folder shared as "anyone with the link".
Each synced photo is stored as photos/drive/<speaker-slug>/<driveFileId>.jpg (2048px, JPEG q80).
"""
import html, json, os, re, subprocess, sys, concurrent.futures as cf

ROOT_FOLDER = "1MLBr7cRp6eb7HG2Cd-YwBbrTazNe4wWD"
BEST_NAME = "best shots"  # sub-folder name inside each speaker folder (case-insensitive)
REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# Drive folder name -> speaker id prefix in speakers.js
FOLDER_TO_SLUG = {
    "Arunachalam N": "arunachalam-n", "Gayathri SE": "gayathri-s-e", "Iswarya VS": "iswarya-vs",
    "Kameshwari Ka": "kameshwari-ka", "Mogith P N": "mogith-p-n", "Nandakumar Devadoss": "nandakumar-devadoss",
    "Pankaj Parkar": "pankaj-parkar", "Prasanna Kannan": "prasanna-kannan", "Prashanth Subrahmanyam": "prashanth-subrahmanyam",
    "Rethiyayini Murugesan": "rethiyayini-murugesan", "Sankaravelu S": "sankara-velu", "Sathish - GDG Salem": "sathish",
    "Sathyaram Sannasi": "sathyaram-sannasi", "Satish VJ": "sathish-gde", "Senthilkumar": "senthil-kumar",
    "Sindhu Manivannan": "sindhu-manivannan", "Stephen Samuel R": "stephen-samuel-r", "Usha Ramani V": "usha-ramani-v",
    "Varun Poladiya": "varun-poladiya", "Venket Raj S": "venket-raj-s",
    # add more here, e.g. "Kabilan Pandidurai": "kabilan-pandidurai", "Dhilip": "dhilip", "Saran Alagarswamy": "saran-alagarswamy", "Chiranjeevi": "chiranjeevi"
}
IMG_EXT = (".jpg", ".jpeg", ".png", ".heic", ".webp")


def ls(folder_id, tries=3):
    for _ in range(tries):  # Drive occasionally returns an empty page; retry before trusting it
        out = subprocess.run(["curl", "-sL", "--max-time", "30", f"https://drive.google.com/embeddedfolderview?id={folder_id}"],
                             capture_output=True, text=True).stdout
        if "flip-entry" in out or "flip-entries" in out: break
    items = []
    for url, title in re.findall(r'<a href="([^"]+)"[^>]*>.*?<div class="flip-entry-title">(.*?)</div>', out, re.S):
        d = re.search(r"/folders/([\w-]+)", url); f = re.search(r"/file/d/([\w-]+)", url)
        if d: items.append(("dir", html.unescape(title), d.group(1)))
        elif f: items.append(("file", html.unescape(title), f.group(1)))
    return items


def fetch(fid, dest):
    tmp = dest + ".dl"
    subprocess.run(["curl", "-sL", "--max-time", "60", "-o", tmp, f"https://drive.google.com/thumbnail?id={fid}&sz=w2048"])
    ok = os.path.exists(tmp) and os.path.getsize(tmp) > 20000
    if ok:
        r = subprocess.run(["sips", "-s", "format", "jpeg", "-s", "formatOptions", "80", "-Z", "2048", tmp, "--out", dest], capture_output=True)
        ok = r.returncode == 0 and os.path.exists(dest)
    if os.path.exists(tmp): os.remove(tmp)
    return ok


def main():
    dry = "--dry-run" in sys.argv
    os.chdir(REPO)
    top = [x for x in ls(ROOT_FOLDER) if x[0] == "dir"]
    if not top:
        print("Could not list the Drive folder (offline or not shared?)"); return 1
    src = open("speakers.js", encoding="utf-8").read()
    sp = json.loads(src[src.index("["):src.rindex("]") + 1])
    by_slug = {re.sub(r"-[0-9a-f]{4}$", "", s["id"]): s for s in sp}

    changed, unmapped = [], []
    for _, name, fid in top:
        best = next((i for k, n, i in ls(fid) if k == "dir" and n.strip().lower() == BEST_NAME), None)
        if not best: continue
        slug = FOLDER_TO_SLUG.get(name)
        if not slug or slug not in by_slug:
            unmapped.append(name); continue
        # Drive sometimes returns a partial list: only trust a listing seen twice in a row.
        files, prev = None, None
        for _ in range(5):
            cur = sorted([(n, i) for k, n, i in ls(best) if k == "file" and n.lower().endswith(IMG_EXT)])
            if cur and cur == prev: files = cur; break
            prev = cur
        if not files:
            print(f"  ? {name}: Drive listing not stable, skipping this run"); continue
        want = [f"photos/drive/{slug}/{i}.jpg" for _, i in files]
        s = by_slug[slug]
        have = [p for p in s["photos"] if p.startswith(f"photos/drive/{slug}/")]
        if have == want and all(os.path.exists(p) for p in want): continue
        print(f"~ {name}: {len(have)} -> {len(want)} photos")
        if dry: changed.append(slug); continue
        os.makedirs(f"photos/drive/{slug}", exist_ok=True)
        todo = [(i, f"photos/drive/{slug}/{i}.jpg") for _, i in files if not os.path.exists(f"photos/drive/{slug}/{i}.jpg")]
        with cf.ThreadPoolExecutor(8) as ex: results = list(ex.map(lambda t: fetch(*t), todo))
        if not all(results):
            print(f"  ! some downloads failed for {name}; will retry next run"); continue
        for f in os.listdir(f"photos/drive/{slug}"):  # remove photos taken out of Best shots
            if f"photos/drive/{slug}/{f}" not in want: os.remove(f"photos/drive/{slug}/{f}")
        others = [p for p in s["photos"] if not p.startswith((f"photos/drive/{slug}/", f"photos/best/{slug}/"))]
        s["photos"] = want + others
        changed.append(slug)

    if unmapped: print("Best-shots folders not linked to a speaker yet:", ", ".join(unmapped))
    if not changed: print("No changes."); return 0
    if dry: return 0
    open("speakers.js", "w", encoding="utf-8").write(src[:src.index("window.SPEAKERS")] + "window.SPEAKERS = " + json.dumps(sp, indent=1, ensure_ascii=False) + ";\n")
    idx = open("index.html", encoding="utf-8").read()
    idx = re.sub(r"\?v=(\d+)", lambda m: f"?v={int(m.group(1)) + 1}", idx)
    open("index.html", "w", encoding="utf-8").write(idx)
    subprocess.run(["git", "add", "-A"], check=True)
    subprocess.run(["git", "commit", "-qm", f"Sync Best shots from Drive: {', '.join(changed)}\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"], check=True)
    subprocess.run(["git", "push", "-q"], check=True)
    print("Published:", ", ".join(changed))
    return 0


if __name__ == "__main__":
    sys.exit(main())
