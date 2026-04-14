/**
 * exporter/index.js
 * Exports filtered leads to:
 *  - A timestamped CSV file
 *  - Google Sheets (via Service Account)
 */

const { createObjectCsvWriter } = require('csv-writer');
const { google } = require('googleapis');
const path = require('path');
const fs = require('fs');
const logger = require('../logger');
require('dotenv').config();

// ─── Config ───────────────────────────────────────────────────────────────────
const OUTPUT_DIR = process.env.OUTPUT_DIR || './output';
const SPREADSHEET_ID = process.env.GOOGLE_SPREADSHEET_ID;
const SHEET_NAME = process.env.GOOGLE_SHEET_NAME || 'Leads';
const KEY_PATH = process.env.GOOGLE_SERVICE_ACCOUNT_KEY_PATH;

if (!fs.existsSync(OUTPUT_DIR)) fs.mkdirSync(OUTPUT_DIR, { recursive: true });

// ─── Column definitions (order matters for CSV + Sheets) ─────────────────────
const COLUMNS = [
  { id: 'name',        title: 'Business Name' },
  { id: 'phone',       title: 'Phone Number' },
  { id: 'address',     title: 'Address' },
  { id: 'category',    title: 'Category' },
  { id: 'rating',      title: 'Rating' },
  { id: 'reviewCount', title: 'Reviews' },
  { id: 'website',     title: 'Website' },
  { id: 'keyword',     title: 'Search Keyword' },
  { id: 'scrapedAt',   title: 'Scraped At' },
];

// ─── CSV Export ───────────────────────────────────────────────────────────────

/**
 * Writes leads to a CSV file.
 * @param {Object[]} leads
 * @returns {Promise<string>} Path to the created file
 */
async function exportToCsv(leads) {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const filePath = path.join(OUTPUT_DIR, `leads_${timestamp}.csv`);

  const writer = createObjectCsvWriter({
    path: filePath,
    header: COLUMNS,
  });

  await writer.writeRecords(leads);
  logger.info(`💾 CSV saved → ${filePath} (${leads.length} rows)`);
  return filePath;
}

// ─── Google Sheets Export ─────────────────────────────────────────────────────

/**
 * Returns an authenticated Google Sheets client.
 */
async function getSheetsClient() {
  if (!KEY_PATH || !fs.existsSync(KEY_PATH)) {
    throw new Error(
      `Google Service Account key not found at: ${KEY_PATH}.\n` +
      'Set GOOGLE_SERVICE_ACCOUNT_KEY_PATH in your .env file.'
    );
  }

  const auth = new google.auth.GoogleAuth({
    keyFile: KEY_PATH,
    scopes: ['https://www.googleapis.com/auth/spreadsheets'],
  });

  const authClient = await auth.getClient();
  return google.sheets({ version: 'v4', auth: authClient });
}

/**
 * Ensures a sheet tab named SHEET_NAME exists; creates it if not.
 * @param {import('googleapis').sheets_v4.Sheets} sheets
 */
async function ensureSheetExists(sheets) {
  const meta = await sheets.spreadsheets.get({ spreadsheetId: SPREADSHEET_ID });
  const exists = meta.data.sheets.some((s) => s.properties.title === SHEET_NAME);

  if (!exists) {
    await sheets.spreadsheets.batchUpdate({
      spreadsheetId: SPREADSHEET_ID,
      requestBody: {
        requests: [{ addSheet: { properties: { title: SHEET_NAME } } }],
      },
    });
    logger.info(`📋 Created new sheet tab: "${SHEET_NAME}"`);
  }
}

/**
 * Appends leads to Google Sheets.
 * First call writes headers + data; subsequent calls append only data rows.
 * @param {Object[]} leads
 */
async function exportToSheets(leads) {
  if (!SPREADSHEET_ID) {
    logger.warn('⚠️  GOOGLE_SPREADSHEET_ID not set — skipping Sheets export');
    return;
  }

  try {
    const sheets = await getSheetsClient();
    await ensureSheetExists(sheets);

    // Check if the sheet already has data (to avoid writing headers again)
    const existing = await sheets.spreadsheets.values.get({
      spreadsheetId: SPREADSHEET_ID,
      range: `${SHEET_NAME}!A1:A1`,
    });

    const hasHeaders = existing.data.values && existing.data.values.length > 0;

    const headerRow = COLUMNS.map((c) => c.title);
    const dataRows = leads.map((lead) => COLUMNS.map((c) => lead[c.id] ?? ''));

    const rows = hasHeaders ? dataRows : [headerRow, ...dataRows];

    await sheets.spreadsheets.values.append({
      spreadsheetId: SPREADSHEET_ID,
      range: `${SHEET_NAME}!A1`,
      valueInputOption: 'USER_ENTERED',
      insertDataOption: 'INSERT_ROWS',
      requestBody: { values: rows },
    });

    logger.info(`📊 Google Sheets updated → ${leads.length} rows appended to "${SHEET_NAME}"`);
  } catch (err) {
    logger.error(`Google Sheets export failed: ${err.message}`);
    logger.info('  → Data was still saved to CSV');
  }
}

// ─── Public API ───────────────────────────────────────────────────────────────

/**
 * Runs both exports.
 * @param {Object[]} leads
 * @returns {Promise<{csvPath: string}>}
 */
async function exportLeads(leads) {
  const csvPath = await exportToCsv(leads);
  await exportToSheets(leads);
  return { csvPath };
}

module.exports = { exportLeads };
