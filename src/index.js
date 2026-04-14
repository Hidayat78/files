#!/usr/bin/env node
/**
 * src/index.js
 * ─────────────────────────────────────────────────────────────
 * Lead Generation System — Entry Point
 *
 * Usage:
 *   node src/index.js --keywords="plumber London,electrician Manchester"
 *   node src/index.js --file=keywords.txt
 *   node src/index.js   (uses DEFAULT_KEYWORDS below)
 * ─────────────────────────────────────────────────────────────
 */

require('dotenv').config();

const yargs = require('yargs/yargs');
const { hideBin } = require('yargs/helpers');
const fs = require('fs');
const chalk = require('chalk');

const logger = require('./logger');
const { scrapeKeywords } = require('./scraper');
const { filterLeads } = require('./filter');
const { exportLeads } = require('./exporter');

// ─── Default keywords (used if none supplied via CLI) ─────────────────────────
const DEFAULT_KEYWORDS = [
  'plumber London',
  'electrician Manchester',
  'painter decorator Birmingham',
  'roofer Leeds',
  'locksmith Glasgow',
];

// ─── CLI Argument Parsing ─────────────────────────────────────────────────────
const argv = yargs(hideBin(process.argv))
  .usage('Usage: $0 [--keywords="kw1,kw2"] [--file=path]')
  .option('keywords', {
    alias: 'k',
    type: 'string',
    description: 'Comma-separated search keywords',
  })
  .option('file', {
    alias: 'f',
    type: 'string',
    description: 'Path to a text file with one keyword per line',
  })
  .help()
  .argv;

function resolveKeywords() {
  if (argv.keywords) {
    return argv.keywords.split(',').map((k) => k.trim()).filter(Boolean);
  }

  if (argv.file) {
    if (!fs.existsSync(argv.file)) {
      logger.error(`Keywords file not found: ${argv.file}`);
      process.exit(1);
    }
    return fs
      .readFileSync(argv.file, 'utf-8')
      .split('\n')
      .map((k) => k.trim())
      .filter(Boolean);
  }

  logger.warn('No keywords provided — using defaults');
  return DEFAULT_KEYWORDS;
}

// ─── Main ─────────────────────────────────────────────────────────────────────
async function main() {
  console.log(chalk.bold.cyan('\n╔══════════════════════════════════════╗'));
  console.log(chalk.bold.cyan('║   🗺  Google Maps Lead Generator     ║'));
  console.log(chalk.bold.cyan('╚══════════════════════════════════════╝\n'));

  const keywords = resolveKeywords();
  logger.info(`📋 Keywords to process (${keywords.length}): ${keywords.join(' | ')}`);

  // 1. Scrape
  logger.info(chalk.yellow('\n─── PHASE 1: Scraping ───────────────────'));
  const rawResults = await scrapeKeywords(keywords);
  logger.info(`Raw results collected: ${rawResults.length}`);

  if (rawResults.length === 0) {
    logger.warn('No results scraped. Check network, keywords, or increase timeouts.');
    process.exit(0);
  }

  // 2. Filter
  logger.info(chalk.yellow('\n─── PHASE 2: Filtering ──────────────────'));
  const leads = filterLeads(rawResults);

  if (leads.length === 0) {
    logger.warn('No leads passed the filter criteria.');
    process.exit(0);
  }

  // 3. Export
  logger.info(chalk.yellow('\n─── PHASE 3: Exporting ──────────────────'));
  const { csvPath } = await exportLeads(leads);

  console.log(chalk.bold.green(`\n✅  Done! ${leads.length} leads exported.`));
  console.log(chalk.green(`   CSV  → ${csvPath}`));
  console.log(chalk.green(`   Sheets → check your Google Spreadsheet\n`));
}

main().catch((err) => {
  logger.error(`Fatal error: ${err.stack}`);
  process.exit(1);
});
