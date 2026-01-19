import { createRequire } from 'module';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

// Use createRequire to load CommonJS modules in ESM context
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
export const require = createRequire(import.meta.url);

// Lazy load fintekkers modules to avoid CommonJS/ESM issues at module load time
// These will be loaded using require() when functions are called
let transactionService: any = null;
let portfolioService: any = null;
let securityService: any = null;

export function getTransactionService() {
    if (!transactionService) {
        const ts = require('@fintekkers/ledger-models/node/wrappers/services/transaction-service/TransactionService');
        transactionService = new ts.TransactionService();
    }
    return transactionService;
}

export function resetTransactionService() {
    transactionService = null;
    console.log('TransactionService instance reset');
}

export function getPortfolioService() {
    if (!portfolioService) {
        const { PortfolioService } = require('@fintekkers/ledger-models/node/wrappers/services/portfolio-service/PortfolioService');
        portfolioService = new PortfolioService();
    }
    return portfolioService;
}

export function getSecurityService() {
    if (!securityService) {
        const { SecurityService } = require('@fintekkers/ledger-models/node/wrappers/services/security-service/SecurityService');
        securityService = new SecurityService();
    }
    return securityService;
}
