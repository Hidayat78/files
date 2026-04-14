/**
 * scraper/index.js
 * Playwright-based Google Maps scraper.
 * Handles dynamic loading, infinite scroll, and random delays.
 */

const { chromium } = require('playwright');
const pRetry = require('p-retry');
const logger = require('../logger');
require('dotenv').config();

// ─── Config ──────────────────────────────────────────────────────────────────
const HEADLESS = process.env.HEADLESS !== 'false';
const DELAY_MIN = parseInt(process.env.DELAY_MIN_MS || '800', 10);
const DELAY_MAX = parseInt(process.env.DELAY_MAX_MS || '2500', 10);
const MAX_RESULTS = parseInt(process.env.MAX_RESULTS_PER_KEYWORD || '80', 10);
const RETRY_ATTEMPTS = parseInt(process.env.RETRY_ATTEMPTS || '3', 10);

// ─── Helpers ─────────────────────────────────────────────────────────────────

/** Random delay between min and max ms */
const randomDelay = (min = DELAY_MIN, max = DELAY_MAX) =>
  new Promise((r) => setTimeout(r, Math.floor(Math.random() * (max - min + 1)) + min));

/** Safe text extraction — returns null if not found */
const safeText = async (element, selector) => {
  try {
    const el = await element.$(selector);
    if (!el) return null;
    return (await el.textContent())?.trim() || null;
  } catch {
    return null;
  }
};

// ─── Main Scraper ─────────────────────────────────────────────────────────────

/**
 * Scrapes Google Maps for a single keyword.
 * @param {import('playwright').BrowserContext} context - Playwright browser context
 * @param {string} keyword - Search term e.g. "plumber London"
 * @returns {Promise<Object[]>} Array of raw business objects
 */
async function scrapeKeyword(context, keyword) {
  const page = await context.newPage();

  try {
    logger.info(`🔍 Scraping: "${keyword}"`);

    const searchUrl = `https://www.google.com/maps/search/${encodeURIComponent(keyword)}`;

    await pRetry(
      async () => {
        await page.goto(searchUrl, { waitUntil: 'domcontentloaded', timeout: 60000 });
        await page.waitForTimeout(3000);
      },
      {
        retries: RETRY_ATTEMPTS,
        onFailedAttempt: (err) => {
          logger.warn(`Retry ${err.attemptNumber}/${RETRY_ATTEMPTS} for "${keyword}": ${err.message}`);
        },
      }
    );

    // Accept cookies if prompted (EU consent)
    try {
      const consentBtn = page.locator('button:has-text("Accept all"), button:has-text("Reject all")').first();
      if (await consentBtn.isVisible({ timeout: 3000 })) {
        await consentBtn.click();
        await randomDelay(500, 1000);
      }
    } catch {
      // No consent dialog — continue
    }

    // Wait for the results sidebar to appear
    await page.waitForSelector('[role="feed"]', { timeout: 15000 }).catch(() => {
      logger.warn(`Results feed not found for "${keyword}" — may be a single result page`);
    });

    await randomDelay();

    // ── Infinite Scroll ──────────────────────────────────────────────────────
    const results = [];
    let previousCount = 0;
    let scrollAttempts = 0;
    const MAX_SCROLL_ATTEMPTS = 20;

    while (results.length < MAX_RESULTS && scrollAttempts < MAX_SCROLL_ATTEMPTS) {
      // Collect all currently visible listing cards
      const cards = await page.$$('[role="feed"] > div[jsaction]');

      for (const card of cards) {
        if (results.length >= MAX_RESULTS) break;

        // Use aria-label as a unique key to avoid duplicates
        const label = await card.getAttribute('aria-label').catch(() => null);
        if (!label || results.some((r) => r._label === label)) continue;

        try {
          // Click card to load detail panel
          await card.click();
          await randomDelay(1000, 1800);

          // Wait for detail pane to load
          await page.waitForSelector('h1.DUwDvf, h1[class*="fontHeadline"]', { timeout: 8000 }).catch(() => { });

          const business = await extractBusinessDetails(page);
          if (business) {
            business._label = label; // internal dedup key
            results.push(business);
            logger.debug(`  ✓ ${business.name || label}`);
          }

          await randomDelay();
        } catch (err) {
          logger.debug(`  ✗ Failed to extract card: ${err.message}`);
        }
      }

      // Check if we've stalled
      if (results.length === previousCount) {
        scrollAttempts++;
      } else {
        scrollAttempts = 0;
        previousCount = results.length;
      }

      // Scroll the feed panel to load more
      const feed = page.locator('[role="feed"]');
      await feed.evaluate((el) => el.scrollBy(0, 600)).catch(() => { });
      await randomDelay(600, 1200);

      // Detect "You've reached the end of the list" message
      const endMsg = await page.$('p.fontBodyMedium span:has-text("end of the list")').catch(() => null);
      if (endMsg) break;
    }

    logger.info(`  → Collected ${results.length} raw results for "${keyword}"`);
    return results;
  } finally {
    await page.close();
  }
}

/**
 * Extracts business details from the currently open detail pane.
 * @param {import('playwright').Page} page
 * @returns {Promise<Object|null>}
 */
async function extractBusinessDetails(page) {
  try {
    // Business name
    const name = await page.$eval(
      'h1.DUwDvf, h1[class*="fontHeadline"]',
      (el) => el.textContent?.trim()
    ).catch(() => null);

    if (!name) return null;

    // Rating
    const ratingText = await page.$eval(
      'div.F7nice span[aria-hidden="true"], span.ceNzKf',
      (el) => el.textContent?.trim()
    ).catch(() => null);
    const rating = ratingText ? parseFloat(ratingText) : null;

    // Review count — looks like "(1,234)"
    const reviewText = await page.$eval(
      'div.F7nice span[aria-label*="review"], button[aria-label*="review"] span',
      (el) => el.getAttribute('aria-label') || el.textContent?.trim()
    ).catch(() => null);
    const reviewCount = reviewText
      ? parseInt(reviewText.replace(/[^0-9]/g, ''), 10) || 0
      : 0;

    // Address
    const address = await page.$eval(
      'button[data-item-id="address"] .Io6YTe, [data-tooltip="Copy address"] .Io6YTe',
      (el) => el.textContent?.trim()
    ).catch(() => null);

    // Phone number
    const phone = await page.$eval(
      'button[data-item-id*="phone"] .Io6YTe, [data-tooltip="Copy phone number"] .Io6YTe',
      (el) => el.textContent?.trim()
    ).catch(() => null);

    // Website URL
    const website = await page.$eval(
      'a[data-item-id="authority"] .Io6YTe, a[aria-label*="website"] .Io6YTe',
      (el) => el.textContent?.trim()
    ).catch(() => null);

    // Category / business type
    const category = await page.$eval(
      'button.DkEaL, [jsaction*="category"] .DkEaL',
      (el) => el.textContent?.trim()
    ).catch(() => null);

    return {
      name,
      rating,
      reviewCount,
      address,
      phone,
      website: website || null,
      category,
      scrapedAt: new Date().toISOString(),
    };
  } catch (err) {
    logger.debug(`extractBusinessDetails error: ${err.message}`);
    return null;
  }
}

// ─── Public API ───────────────────────────────────────────────────────────────

/**
 * Runs the scraper for multiple keywords sequentially.
 * @param {string[]} keywords
 * @returns {Promise<Object[]>} Combined raw results
 */
async function scrapeKeywords(keywords) {
  const browser = await chromium.launch({
    headless: HEADLESS,
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-blink-features=AutomationControlled',
    ],
  });

  // One persistent context so cookies/session stay consistent
  const context = await browser.newContext({
    locale: 'en-GB',
    geolocation: { longitude: -0.1276, latitude: 51.5074 }, // London default
    permissions: ['geolocation'],
    userAgent:
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
    viewport: { width: 1280, height: 900 },
  });

  const allResults = [];

  try {
    for (const keyword of keywords) {
      try {
        const results = await scrapeKeyword(context, keyword);
        allResults.push(...results.map((r) => ({ ...r, keyword })));
      } catch (err) {
        logger.error(`Failed to scrape "${keyword}": ${err.message}`);
      }

      // Polite gap between keywords
      if (keywords.indexOf(keyword) < keywords.length - 1) {
        logger.info('⏳ Cooling down between keywords…');
        await randomDelay(3000, 6000);
      }
    }
  } finally {
    await context.close();
    await browser.close();
  }

  return allResults;
}

module.exports = { scrapeKeywords };
