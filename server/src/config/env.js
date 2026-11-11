/**
 * Centralised configuration.
 *
 * Every secret and environment-specific value is read from process.env here
 * (NFR-2: "secrets shall be stored in environment variables"). The rest of the
 * codebase imports this object instead of touching process.env directly, which
 * keeps configuration in one place and makes it easy to override in tests.
 */
require('dotenv').config();

const config = {
  env: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT) || 5000,
  mongoUri: process.env.MONGODB_URI || '',
  jwtSecret: process.env.JWT_SECRET || '',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d', // SSS-2: session persists for 7 days
  clientOrigins: (process.env.CLIENT_ORIGIN || 'http://localhost:5173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
  bcryptRounds: 10,
};

/**
 * Fail fast in production if a required secret is missing, instead of
 * starting a server that silently issues insecure tokens.
 */
function assertProductionConfig(cfg = config) {
  const missing = [];
  if (!cfg.mongoUri) missing.push('MONGODB_URI');
  if (!cfg.jwtSecret) missing.push('JWT_SECRET');
  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
  }
}

module.exports = { config, assertProductionConfig };
