#!/usr/bin/env python3
"""
Spotify → YouTube link scraper.

Usage:
    python3 spotify_scraping.py <spotify_playlist_url> [--clean]
    python3 spotify_scraping.py  (prompts for URL)

    --clean   Prefer clean/radio-edit versions of songs over explicit ones.
              If omitted, any version (clean or explicit) is fine.

No credentials needed. Uses Chrome to load the full playlist page.

Output:
    /Users/Brayd/Desktop/DJ Music/CSV Scrapes/<playlist_name>.csv
"""

from __future__ import annotations

import sys
import csv
import re
import time
from datetime import date
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor, as_completed

import yt_dlp
from selenium import webdriver
from selenium.webdriver.chrome.options import Options
from selenium.webdriver.chrome.service import Service
from selenium.webdriver.common.by import By
from selenium.webdriver.support.ui import WebDriverWait
from selenium.webdriver.support import expected_conditions as EC
from webdriver_manager.chrome import ChromeDriverManager

OUTPUT_DIR = Path("/Users/Brayd/Desktop/DJ Music/CSV Scrapes")
MAX_WORKERS = 8
USER_AGENT = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36"
EXTENDED_KEYWORDS = frozenset({"extended mix", "extended version", "extended edit"})
CLEAN_KEYWORDS = frozenset({"clean", "clean version", "clean edit", "radio edit", "radio version"})
EXPLICIT_KEYWORDS = frozenset({"explicit", "explicit version", "dirty"})


def get_playlist_tracks(playlist_url: str) -> tuple[str, list[tuple[str, str]]]:
    """Load the Spotify playlist in Chrome, scroll through all tracks, return (name, [(song, artist)])."""
    opts = Options()
    opts.add_argument("--headless=new")
    opts.add_argument("--no-sandbox")
    opts.add_argument("--disable-dev-shm-usage")
    opts.add_argument("--window-size=1920,1080")
    opts.add_argument(f"--user-agent={USER_AGENT}")
    opts.add_experimental_option("excludeSwitches", ["enable-automation"])
    opts.add_experimental_option("useAutomationExtension", False)

    driver = webdriver.Chrome(service=Service(ChromeDriverManager().install()), options=opts)
    driver.execute_cdp_cmd("Page.addScriptToEvaluateOnNewDocument", {
        "source": "Object.defineProperty(navigator, 'webdriver', {get: () => undefined})"
    })

    try:
        driver.get(playlist_url)

        WebDriverWait(driver, 20).until(
            EC.presence_of_element_located((By.CSS_SELECTOR, '[data-testid="tracklist-row"]'))
        )

        # Playlist name
        try:
            playlist_name = driver.find_element(By.CSS_SELECTOR, '[data-testid="entityTitle"]').text.strip()
        except Exception:
            playlist_name = driver.title.split(" - ")[0].strip()

        # Find the scrollable container that holds the track list
        scroller = driver.execute_script("""
            for (let el of document.querySelectorAll('*')) {
                let s = window.getComputedStyle(el);
                if ((s.overflowY === 'auto' || s.overflowY === 'scroll') && el.scrollHeight > el.clientHeight)
                    return el;
            }
        """)

        seen: set[tuple[str, str]] = set()
        tracks: list[tuple[str, str]] = []

        def collect_visible_rows() -> None:
            for row in driver.find_elements(By.CSS_SELECTOR, '[data-testid="tracklist-row"]'):
                try:
                    title = row.find_element(
                        By.CSS_SELECTOR, '[data-testid="internal-track-link"] div'
                    ).text.strip()
                    artist_els = row.find_elements(By.CSS_SELECTOR, 'a[href*="/artist/"]')
                    artist = artist_els[0].text.strip() if artist_els else ""
                    key = (title, artist)
                    if title and key not in seen:
                        seen.add(key)
                        tracks.append(key)
                except Exception:
                    continue

        while True:
            collect_visible_rows()

            # Check if we've reached the bottom of the scrollable container
            at_bottom = driver.execute_script(
                "return arguments[0].scrollTop + arguments[0].clientHeight >= arguments[0].scrollHeight - 10",
                scroller,
            )
            if at_bottom:
                # One final collect after reaching the bottom, then stop
                collect_visible_rows()
                break

            driver.execute_script("arguments[0].scrollTop += 600", scroller)
            time.sleep(0.8)

        return playlist_name, tracks

    finally:
        driver.quit()


def score_result(entry: dict, song: str, artist: str, prefer_clean: bool = False) -> int:
    title   = (entry.get("title")   or "").lower()
    channel = (entry.get("channel") or entry.get("uploader") or "").lower()
    song_l   = song.lower()
    artist_l = artist.lower()

    is_remix_target = "remix" in song_l or "mashup" in song_l

    s = 0
    if "- topic" in channel:
        s += 10
    if song_l in title:
        s += 5
    if artist_l in title or artist_l in channel:
        s += 3
    if any(kw in title for kw in ["lyric", "lyrics", "audio"]):
        s += 2
    if any(kw in title for kw in EXTENDED_KEYWORDS):
        s += 4
    for kw in ["cover", "live", "tutorial", "karaoke", "reaction"]:
        if kw in title:
            s -= 5

    if is_remix_target:
        # The Spotify track itself is a remix/mashup, so the YouTube match
        # should also be the remix, not the original — reward it instead.
        if "remix" in title or "mashup" in title:
            s += 6
        else:
            s -= 6
        if " - " in song:
            remix_tag = song.split(" - ", 1)[1].lower()
            if remix_tag and remix_tag in title:
                s += 4
    else:
        for kw in ["remix", "mashup"]:
            if kw in title:
                s -= 5

    if prefer_clean:
        if any(kw in title for kw in CLEAN_KEYWORDS):
            s += 6
        if any(kw in title for kw in EXPLICIT_KEYWORDS):
            s -= 6
    return s


def search_youtube(song: str, artist: str, prefer_clean: bool = False) -> str | None:
    """Return the best YouTube match, preferring extended mixes (and clean versions, if requested)."""
    queries = [f"ytsearch5:{song} {artist} extended mix", f"ytsearch5:{song} {artist}"]
    if prefer_clean:
        queries.insert(0, f"ytsearch5:{song} {artist} clean")
    try:
        with yt_dlp.YoutubeDL({"quiet": True, "no_warnings": True, "extract_flat": True}) as ydl:
            seen_ids: set[str] = set()
            all_entries: list[dict] = []
            for query in queries:
                result = ydl.extract_info(query, download=False)
                if result and result.get("entries"):
                    for e in result["entries"]:
                        if e.get("id") and e["id"] not in seen_ids:
                            seen_ids.add(e["id"])
                            all_entries.append(e)
            if not all_entries:
                return None
            best = max(all_entries, key=lambda e: score_result(e, song, artist, prefer_clean))
            return f"https://www.youtube.com/watch?v={best['id']}"
    except Exception as e:
        print(f"  Error searching '{song}' by {artist}: {e}")
    return None


def load_existing_tracks(ref_path: Path) -> set[tuple[str, str]]:
    existing: set[tuple[str, str]] = set()
    if not ref_path.exists():
        return existing
    with open(ref_path, newline="", encoding="utf-8") as f:
        for row in csv.DictReader(f):
            existing.add((row["Song"], row["Artist"]))
    return existing


def main() -> None:
    args = sys.argv[1:]
    prefer_clean = "--clean" in args
    args = [a for a in args if a != "--clean"]
    playlist_url = args[0] if args else input("Spotify playlist URL: ").strip()
    if prefer_clean:
        print("Preferring clean versions where available.")

    print("Loading playlist in Chrome...")
    playlist_name, tracks = get_playlist_tracks(playlist_url)
    total = len(tracks)
    print(f'Playlist: "{playlist_name}" — {total} tracks')

    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    safe_name = re.sub(r'[<>:"/\\|?*]', "_", playlist_name)
    links_path = OUTPUT_DIR / f"{safe_name}.csv"
    ref_path   = OUTPUT_DIR / f"{safe_name}_tracks.csv"

    existing = load_existing_tracks(ref_path)
    new_tracks = [(i, s, a) for i, (s, a) in enumerate(tracks) if (s, a) not in existing]

    if existing:
        print(f"Skipping {len(existing)} already-scraped tracks, {len(new_tracks)} new.")
    if not new_tracks:
        print("Nothing new to scrape.")
        return

    print(f"Searching YouTube ({MAX_WORKERS} concurrent workers)...")
    new_results: dict[int, str | None] = {}

    def search_task(idx: int, song: str, artist: str) -> tuple[int, str | None]:
        link = search_youtube(song, artist, prefer_clean)
        print(f"  {song} — {link or 'NOT FOUND'}")
        return idx, link

    with ThreadPoolExecutor(max_workers=MAX_WORKERS) as executor:
        futures = {executor.submit(search_task, i, s, a): i for i, s, a in new_tracks}
        for future in as_completed(futures):
            idx, link = future.result()
            new_results[idx] = link

    # Append to links CSV with date separator if file already has content
    add_separator = links_path.exists() and links_path.stat().st_size > 0
    with open(links_path, "a", newline="", encoding="utf-8") as f:
        writer = csv.writer(f)
        if add_separator:
            writer.writerow([f"--- {date.today()} ---"])
        for i, _, _ in sorted(new_tracks):
            link = new_results.get(i) or ""
            if link:
                writer.writerow([link])

    # Append to reference CSV
    write_header = not ref_path.exists()
    with open(ref_path, "a", newline="", encoding="utf-8") as f:
        writer = csv.writer(f)
        if write_header:
            writer.writerow(["Song", "Artist"])
        for i, song, artist in sorted(new_tracks):
            if new_results.get(i):
                writer.writerow([song, artist])

    newly_found = sum(1 for r in new_results.values() if r)
    print(f"\nDone — {newly_found}/{len(new_tracks)} new links found ({len(existing) + newly_found}/{total} total).")
    print(f"Links:     {links_path}")
    print(f"Reference: {ref_path}")


if __name__ == "__main__":
    main()
