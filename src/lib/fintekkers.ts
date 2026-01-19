/**
 * Fintekkers integration module
 * 
 * This is a barrel export file that re-exports functions from specialized modules:
 * - Transaction functions: ./fintekkers/transaction
 * - Portfolio functions: ./fintekkers/portfolio
 * - Security functions: ./fintekkers/security
 */

export { uploadTrade, getTransactionsByPortfolio } from './fintekkers/transaction.js';
export { ensurePortfolio } from './fintekkers/portfolio.js';
export { getSecurityByIdentifier, ensureSecurity, getOrCreateSecurity } from './fintekkers/security.js';

// Re-export utilities if needed
export { getTransactionService, getPortfolioService, getSecurityService, require } from './fintekkers/utils.js';
