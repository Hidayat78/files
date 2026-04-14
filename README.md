# 🗺 Google Maps Lead Generator

Automatically finds UK small businesses **without websites** on Google Maps —
prime targets for selling them a static website.

---

## Project Structure

```
lead-gen/
├── src/
│   ├── index.js            ← Entry point + CLI
│   ├── scraper/index.js    ← Playwright scraper (infinite scroll, retries)
│   ├── filter/index.js     ← Lead qualification logic
│   ├── exporter/index.js   ← CSV + Google Sheets writer
│   └── logger/index.js     ← Winston logger (console + file)
├── dashboard/              ← React lead viewer
│   ├── src/
│   │   ├── App.jsx
│   │   └── index.js
│   └── public/index.html
├── credentials/            ← (you create) put service-account.json here
├── output/                 ← generated CSV files land here
├── logs/                   ← combined.log + errors.log
├── keywords.txt            ← one keyword per line
├── .env.example
└── README.md
```

---

## Installation

### 1. Clone and install scraper dependencies

```bash
cd lead-gen
npm install
npx playwright install chromium   # download browser binary
```

### 2. Set up environment

```bash
cp .env.example .env
# Edit .env with your settings
```

### 3. Google Sheets setup (optional but recommended)

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create a project → enable **Google Sheets API**
3. Create a **Service Account** → download the JSON key
4. Place the key at `./credentials/service-account.json`
5. Share your Google Spreadsheet with the service account email (Editor role)
6. Copy the Spreadsheet ID from the URL into `.env`

### 4. Install and start the dashboard

```bash
cd dashboard
npm install
npm start      # opens http://localhost:3000
```

---

## Running the Scraper

```bash
# Use built-in default keywords
node src/index.js

# Pass keywords via CLI flag
node src/index.js --keywords="plumber London,electrician Manchester,roofer Leeds"

# Load from file (one keyword per line)
node src/index.js --file=keywords.txt
```

### Sample Output

```
╔══════════════════════════════════════╗
║   🗺  Google Maps Lead Generator     ║
╚══════════════════════════════════════╝

14:32:01 [info] Keywords to process (3): plumber London | electrician Manchester | roofer Leeds

─── PHASE 1: Scraping ───────────────────
14:32:02 [info] 🔍 Scraping: "plumber London"
14:32:18 [info]   → Collected 67 raw results for "plumber London"
...

─── PHASE 2: Filtering ──────────────────
14:34:55 [info] 🔎 Filtering 189 raw results (min reviews: 10)
14:34:55 [info]   ✅ 43 leads passed the filter

─── PHASE 3: Exporting ──────────────────
14:34:55 [info] 💾 CSV saved → ./output/leads_2024-06-01T14-34-55.csv (43 rows)
14:34:56 [info] 📊 Google Sheets updated → 43 rows appended to "Leads"

✅  Done! 43 leads exported.
   CSV  → ./output/leads_2024-06-01T14-34-55.csv
   Sheets → check your Google Spreadsheet
```

---

## .env Reference

| Variable | Default | Description |
|---|---|---|
| `GOOGLE_SERVICE_ACCOUNT_KEY_PATH` | — | Path to service account JSON |
| `GOOGLE_SPREADSHEET_ID` | — | ID from Google Sheets URL |
| `GOOGLE_SHEET_NAME` | `Leads` | Tab name in the spreadsheet |
| `HEADLESS` | `true` | `false` to watch the browser |
| `DELAY_MIN_MS` | `800` | Min ms between actions |
| `DELAY_MAX_MS` | `2500` | Max ms between actions |
| `MAX_RESULTS_PER_KEYWORD` | `80` | Cap per search term |
| `RETRY_ATTEMPTS` | `3` | Retries on network failure |
| `MIN_REVIEWS` | `10` | Minimum review threshold |
| `OUTPUT_DIR` | `./output` | Where CSVs are saved |
| `LOG_DIR` | `./logs` | Where logs are saved |

---

## Dashboard

Load any generated CSV into the React dashboard to:

- View all leads in a sortable, filterable table
- Filter by search keyword
- Search by name / address / phone
- See rating stars and review counts
- Select rows and export a subset to CSV

---

## Tips

- Set `HEADLESS=false` to debug scraping visually
- Google Maps typically returns ~80-120 results per keyword
- More specific keywords (city + trade) yield better leads
- Run at off-peak hours to reduce chance of rate limiting
- Rotate between different keyword batches across sessions
