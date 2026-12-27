# Family Tax Planner

A **privacy-first Windows desktop application** for estimating quarterly **Federal (IRS), New York State, and New York City** taxes (Married Filing Jointly) starting in **2027**, calculating exact **IRA withdrawal amounts & tax withholdings**, and keeping a plain-English **Family Continuity Guide** printable as a PDF.

## Privacy & Read-Only Auto-Updates

- **Your tax data never leaves your PC:** The app UI runs inside an isolated Electron session whose `onBeforeRequest` firewall cancels **100%** of outbound network requests (plus a strict `connect-src 'none'` CSP in [index.html](index.html)).
- **Read-only app updates only:** Only Electron's main-process updater can fetch new releases from GitHub Releases using **read-only `GET`/`HEAD` requests** to `github.com/AlanFeder/tax-planning1` (and GitHub's release asset CDN). Every `POST`/`PUT`/`PATCH`/`DELETE` request and every other host is blocked at the session layer.
- **No cloud, no logins, no raw JSON editing:** Everything auto-saves silently inside Windows `%APPDATA%\Family Tax Planner\family-tax-planner.dat`, with rolling daily local snapshots kept automatically in `%APPDATA%\Family Tax Planner\backups\`.
- **Automatic safety backup before updates:** Clicking **Restart & Install Update** saves a `pre-update-v<version>-<date>.taxbackup` snapshot before installing, and your saved tax years stay untouched across upgrades.
- **Manual Backup / Restore:** Use **Setup & Tax Rules → Save Backup File (`.taxbackup`)** anytime to copy your plan to a USB drive or folder.

---

## How to Download & Install on Windows

1. Download the latest release from:  
   **https://github.com/AlanFeder/tax-planning1/releases/latest**
2. Choose **`Family-Tax-Planner-<version>-Setup.exe`** *(e.g. `Family-Tax-Planner-1.2.0-Setup.exe` — recommended; supports 1-click auto-updates and creates Desktop & Start Menu shortcuts)*.  
   - *Alternative:* `Family-Tax-Planner-<version>-Portable.exe` runs immediately without installing, though Portable mode cannot self-update automatically.
3. The first time you run an unsigned installer, Windows SmartScreen may show *"Windows protected your PC"*. Click **More info → Run anyway**. New installs start completely clean at `$0` with focus-clearing `Sample:` placeholders in text boxes.

---

## How Updates Work

- **Annual tax bracket changes (2028+):** New years start from the latest official brackets in the app and **automatically upgrade** when an app update adds official brackets for that year (unless you edited them manually). You can also edit Federal, NYS, and NYC brackets, standard deductions, SALT caps, and NY pension exclusions directly inside **Setup & Tax Rules → Edit Tax Brackets & Statutory Constants** — no reinstall needed!
- **App updates & bug fixes:** Whenever a new version tag (e.g., `v1.1.0`) is pushed to GitHub, GitHub Actions builds and publishes a new Release with `latest.yml`. Installed copies automatically check in the background on startup (silently if offline) and display a **1-click update banner** when a newer version is ready — or click **Setup & Tax Rules → Check for Updates** anytime.

---

## What's Built In (Official 2026 & 2027 MFJ Rules)

All numbers are editable directly inside **Setup & Tax Rules** (no code or JSON editing needed):

- **Federal (IRS Rev. Proc. 2025-32 / 2026-35 + OBBBA / P.L. 119-21):**
  - 2026 Standard Deduction: `$32,200` (`+$1,650`/spouse 65+); SALT Cap `$40,400` phasing out above `$505,000` MAGI; SGO credit starts in 2027 (`$0` cap in 2026).
  - 2027 Standard Deduction: `$33,200` (`+$1,700` per spouse age 65+; plus optional OBBBA `$6,000`/spouse senior bonus phasing out above `$150,000` MAGI).
  - Ordinary Brackets (10%–37%) and LTCG/Qualified Dividend Brackets (0%/15%/20%).
  - 2027 OBBBA SALT Cap: `$40,804`, phasing down by `30%` of MAGI over `$510,050` to a `$10,000` floor.
  - 2027 Federal Scholarship Tax Credit (SGO, § 25F): nonrefundable credit up to `$1,700`/spouse (`$3,400` MFJ via 2 separate gifts), plus catch-all Other Federal Tax Credits (e.g., Foreign Tax Credit).
  - Optional toggles for Advanced Investment Mode (qualified dividends, US Treasury, muni bonds), 3.8% NIIT, 0.5% charitable AGI floor, and a fixed Federal deduction override to match an existing spreadsheet.
- **New York State (NY Tax Law § 601(a) 2026 & 2027 rates):**
  - 2026 rates `3.9%–10.9%` and 2027 rates `3.8%–10.9%`, Standard Deduction `$16,050`, `$20,000` per-spouse private pension exclusion, 100% Social Security exemption, and optional NY Tax Benefit Recapture (Form IT-201).
- **New York City:**
  - Resident rates (`3.078%` to `3.876%`). Always displays the exact **NYS vs. NYC box split** for combined **Form IT-2105** online payments.

---

## Features

1. **Overview & Quarterly Plan:** Live projected Federal/NYS/NYC taxes, **At-a-Glance Tax Scorecard** (`Unpaid % < 10%` goal), Safe Harbor status (90% current year vs 100%/110% prior year), Q1–Q4 payment cards with combined NY auto-split entry & PDF receipt reminders, and a Federal bracket visual meter.
2. **Income & Deductions:** Bucket 1A pensions (with `Act` badges, plus collapsible future Social Security & RMDs), Bucket 1B brokerage dividends/CDs/bank interest (`Est`/`Act` badges + actual override), Bucket 1C one-off edge items, taxable life insurance gains & realized gains/losses (`-$3,000` annual loss cap + carryforward), **Bucket 2 actual IRA withdrawals taken** (inline add/edit/remove with real gross & withholdings), full-year income & taxable income recap, deductions, and prior-year Safe Harbor inputs.
3. **IRA Withdrawal & Withholding Calculator:** Pure what-if sizing calculator for **Net Cash → Gross Withdrawal** (or reverse Gross → Net) handling bracket jumps, SALT deduction/cap effects (with a clear taxable-income bridge), and NY recapture — complete with whole-percent brokerage screen shortcuts, an optional editable **Copy to Income & Deductions** button, and a link to your baseline withdrawals.
4. **How It Works & Family Guide:** Plain-English personalized summary, live line-by-line math audit, quarter-by-quarter IRS/NY/Brokerage checklist, editable Family Account Directory, and **Save Printable Guide (PDF)**.
5. **Setup & Tax Rules:** Household profile, spreadsheet-matching toggles, editable bracket tables with provenance badges (`Official`, `Placeholder`, `Custom Edited`), **Add 2026 Validation Year**, 1-click software updates, offline backup/restore (`.taxbackup`), CSV summary export, and **Rollover to Next Tax Year**.

---

## Validating Against an Existing Spreadsheet

1. Launch the app and go to **Setup & Tax Rules → Start Blank for 2027** (or overwrite the illustrative sample data directly).
2. Keep **Simple Mode** active initially so all brokerage dividends and bank interest are treated as ordinary income.
3. Enter pensions (and fixed withholdings), planned dividends/interest, charitable donations, and 2026 Safe Harbor totals.
4. Compare **How It Works & Guide → Step-by-Step Math Audit** line by line against the spreadsheet. Toggle **NY Tax Benefit Recapture**, **SALT Phaseout**, or **Fixed Federal Deduction Override** if needed to align with any spreadsheet assumptions.

---

## Local Development & Releases

```bash
npm install
npm test            # Run Vitest unit tests for tax engine, IRA solver & schema migration
npm run typecheck   # Type-check renderer & Electron main process
npm run dev         # Start local Vite preview server
npm run build       # Build dist/ and dist-electron/
```

To publish a new Windows release: bump `"version"` in `package.json`, commit to `main`, and push a matching version tag:

```bash
git tag -a v1.1.0 -m "Family Tax Planner v1.1.0"
git push origin main v1.1.0
```
