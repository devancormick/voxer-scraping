# Voxer Scraping (Google Apps Script)

Google Apps Script that pulls Voxer message data (pictures and metadata) from a cloud endpoint and writes results into a Google Sheet. Adapted to work with Voxer’s updated system.

## What it does

- Calls a PHP cloud function to get latest Voxer messages.
- Filters by subject **Pictures** and by **last business day** (e.g. Monday → previous Friday).
- Writes up to 6 columns (A–F) into the sheet **Scraping Tool 1**.
- Inserts `=IMAGE(url)` for picture URLs that meet size/dimension limits; skips oversize images.
- Optional incremental run (no clear) via `getVoxerImagesData(1)`.

## Setup

1. In Google Drive, create or open a Google Sheet.
2. Add a sheet named **Scraping Tool 1** (if it doesn’t exist).
3. Extensions → Apps Script. Remove any default code.
4. Create two files in the script project:
   - `Code.gs` — paste the contents of `Code.gs` from this repo.
   - (Optional) Adjust `appsscript.json` if you use the manifest (e.g. time zone, OAuth scopes).
5. Save and authorize the script when prompted (spreadsheet + external request scopes).
6. Run `runVoxerImagesData` from the editor or add a custom menu/trigger to run it.

## Config

- **Cloud function URL:** `http://34.135.107.149/latest_voxer_messages.php` (token in query string in code).
- **Sheet name:** `Scraping Tool 1`.
- **Image limits:** 5MB, 2000×2000 px (change `maxSize`, `maxWidth`, `maxHeight` in `Code.gs` if needed).

## Files

| File             | Purpose                          |
|------------------|----------------------------------|
| `Code.gs`        | All script logic (date, fetch, filter, write, images). |
| `appsscript.json`| Manifest (time zone, OAuth scopes). |

## Repository

This repository is **private**.

---

## License

Proprietary. All rights reserved.
