/**
 * filter/index.js
 * Filters raw scraped results to only keep qualifying leads.
 *
 * A lead qualifies when:
 *  1. It has NO website (null / empty)
 *  2. It has MORE than MIN_REVIEWS reviews
 */

const logger = require('../logger');
require('dotenv').config();

const MIN_REVIEWS = parseInt(process.env.MIN_REVIEWS || '10', 10);

/**
 * @param {Object[]} businesses - Raw scrape results
 * @returns {Object[]} Filtered leads
 */
function filterLeads(businesses) {
  logger.info(`🔎 Filtering ${businesses.length} raw results (min reviews: ${MIN_REVIEWS})`);

  const leads = businesses.filter((biz) => {
    // Must have no website
    const hasWebsite = biz.website && biz.website.trim().length > 0;
    if (hasWebsite) return false;

    // Must have enough reviews to show legitimacy
    const reviews = biz.reviewCount || 0;
    if (reviews <= MIN_REVIEWS) return false;

    return true;
  });

  // Remove internal dedup key before export
  const clean = leads.map(({ _label, ...rest }) => rest);

  logger.info(`  ✅ ${clean.length} leads passed the filter`);
  return clean;
}

module.exports = { filterLeads };
