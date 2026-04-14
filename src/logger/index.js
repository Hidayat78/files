/**
 * logger.js
 * Centralised Winston logger — writes to console + rolling log files.
 */

const { createLogger, format, transports } = require('winston');
const path = require('path');
const fs = require('fs');

require('dotenv').config();

const LOG_DIR = process.env.LOG_DIR || './logs';

// Ensure log directory exists
if (!fs.existsSync(LOG_DIR)) fs.mkdirSync(LOG_DIR, { recursive: true });

const { combine, timestamp, printf, colorize, errors } = format;

// Pretty console format
const consoleFormat = printf(({ level, message, timestamp, stack }) => {
  return `${timestamp} [${level}] ${stack || message}`;
});

// JSON format for log files (easier to parse later)
const fileFormat = combine(
  timestamp(),
  errors({ stack: true }),
  format.json()
);

const logger = createLogger({
  level: 'debug',
  format: combine(errors({ stack: true }), timestamp({ format: 'HH:mm:ss' })),
  transports: [
    // Coloured console output
    new transports.Console({
      format: combine(colorize(), consoleFormat),
    }),
    // All logs to combined file
    new transports.File({
      filename: path.join(LOG_DIR, 'combined.log'),
      format: fileFormat,
      maxsize: 5 * 1024 * 1024, // 5 MB
      maxFiles: 3,
    }),
    // Errors only
    new transports.File({
      filename: path.join(LOG_DIR, 'errors.log'),
      level: 'error',
      format: fileFormat,
    }),
  ],
});

module.exports = logger;
