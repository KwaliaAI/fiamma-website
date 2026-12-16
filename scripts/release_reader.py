"""Insert a complete, released Supabase reader from its pinned Drive manuscript."""
import argparse
from datetime import datetime, timezone
from hashlib import sha256
import json
from pathlib import Path
import re
import subprocess
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]
API = "https://mpohvxobtbuuxzhxrbpy.supabase.co/rest/v1/"


def request(path, rows=None):
    config = (Path.home() / "workspace/catalog/.env.server").read_text()
    key = next(line.split("=", 1)[1].strip().strip("\"'") for line in config.splitlines()
               if line.startswith("SUPABASE_SERVICE_ROLE_KEY="))
    headers = {"apikey": key, "Authorization": "Bearer " + key,
               "Content-Type": "application/json", "Prefer": "return=minimal"}
    data = None if rows is None else json.dumps(rows).encode()
    with urlopen(Request(API + path, data=data, headers=headers), timeout=45) as response:
        return json.loads(response.read() or "null")


def prepare(book, manifest):
    source = f"gdrive:ClaudeCode/Catalog/fiamma/{book}/production/canonical/"
    raw = subprocess.check_output(["rclone", "cat", source + "MANUSCRIPT.md"])
    sums = subprocess.check_output(["rclone", "cat", source + "SHA256SUMS"], text=True)
    digest = sha256(raw).hexdigest()
    if digest != manifest["manuscriptSha256"] or digest + "  MANUSCRIPT.md" not in sums.splitlines():
        raise SystemExit("Manuscript does not match the approved release and SHA256SUMS")
    parts = re.split(r"^#{1,2} (.+)$", raw.decode(), flags=re.M)
    if parts[0] or len(parts) != 2 * len(manifest["chapters"]) + 1:
        raise SystemExit("Unexpected chapter structure")
    rows = []
    for n, chapter in enumerate(manifest["chapters"], 1):
        title, body = parts[2*n-1].strip(), parts[2*n].strip()
        if (not title or not body or chapter["chapter_number"] != n
                or sha256(body.encode()).hexdigest() != chapter["sha256"]):
            raise SystemExit(f"Chapter {n} failed verification")
        rows.append(dict(book_id=book, chapter_number=n, chapter_title=title,
                         content_md=body, word_count=len(body.split())))
    return rows


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("book", choices=["casey-blake-003-odd-numbers", "akm-005-hard-launch"])
    parser.add_argument("--publish", action="store_true", help="insert missing reader once the UTC release date arrives")
    args = parser.parse_args()
    book = args.book
    manifest = json.loads((ROOT / "public/data/reader" / book / "manifest.json").read_text())
    date = json.loads((ROOT / "src/data/retail.json").read_text())[book]["ebook_release_date"]
    if manifest["bookId"] != book or manifest["source"] != "supabase" or date != manifest["releaseDate"]:
        raise SystemExit("Release metadata mismatch")
    if args.publish and datetime.now(timezone.utc).date().isoformat() < date:
        raise SystemExit(f"Reader held until {date} UTC")
    rows = prepare(book, manifest)
    print(f"{book}: {len(rows)} chapters verified against Drive and pinned digests")
    if not args.publish:
        return
    if request(f"fiamma_books?select=visible&title_id=eq.{book}") != [{"visible": True}]:
        raise SystemExit("Visible reader metadata required")
    query = (f"fiamma_chapters?book_id=eq.{book}&order=chapter_number"
             "&select=book_id,chapter_number,chapter_title,content_md,word_count")
    if not request(query):
        request("fiamma_chapters", rows)
    if request(query) != rows:
        raise SystemExit("Database content differs. No rows were replaced.")
    print("All chapters match the live reader database.")


if __name__ == "__main__":
    main()
