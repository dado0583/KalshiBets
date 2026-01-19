import { require, getTransactionService, resetTransactionService } from './utils.js';
import { getOrCreateSecurity } from './security.js';
import { ensurePortfolio } from './portfolio.js';
import pkg from '@fintekkers/ledger-models/node/fintekkers/models/position/position_status_pb.js';
const { PositionStatusProto } = pkg;

/**
 * Get all transactions for a portfolio
 * @param portfolioName - The name of the portfolio to filter by
 * @param maxResults - Maximum number of results to return (default: 1000)
 * @returns Array of Transaction objects
 */
export async function getTransactionsByPortfolio(
    portfolioName: string,
    maxResults: number = 1000
): Promise<any[]> {
    try {
        const { PositionFilter } = require('@fintekkers/ledger-models/node/wrappers/models/position/positionfilter');
        const { FieldProto } = require('@fintekkers/ledger-models/node/fintekkers/models/position/field_pb');
        const { ZonedDateTime } = require('@fintekkers/ledger-models/node/wrappers/models/utils/datetime');

        const service = getTransactionService();
        const now = ZonedDateTime.now();

        // Ensure portfolio exists first
        const portfolio = await ensurePortfolio(portfolioName);
        if (!portfolio || !portfolio.proto) {
            console.warn(`Portfolio not found: ${portfolioName}`);
            return [];
        }

        // Create position filter to search by portfolio
        const filter = new PositionFilter();
        filter.addEqualsFilter(FieldProto.PORTFOLIO_NAME, portfolioName);

        // Search for transactions with timeout to prevent hanging
        try {
            const searchPromise = service.searchTransaction(now.toProto(), filter, maxResults);
            const timeoutPromise = new Promise((_, reject) => {
                setTimeout(() => {
                    // Reset service instance on timeout to clear any stuck connections
                    resetTransactionService();
                    reject(new Error('Transaction search timeout after 10 seconds'));
                }, 10000); // Reduced to 10 seconds
            });

            const transactions = await Promise.race([searchPromise, timeoutPromise]) as any[];
            return transactions || [];
        } catch (error: any) {
            // If it's a timeout or connection error, reset service and return empty array
            if (error.message?.includes('timeout') || error.code === 14 || error.code === 2) {
                console.warn(`Transaction search failed or timed out for portfolio ${portfolioName}:`, error.message);
                resetTransactionService(); // Reset to clear stuck connections
                return [];
            }
            // Reset service on any error to prevent connection issues
            resetTransactionService();
            throw error;
        }
    } catch (error) {
        console.error(`Failed to get transactions for portfolio ${portfolioName}:`, error);
        throw error;
    }
}

export async function uploadTrade(trade: any): Promise<{ isOk: boolean; response?: any; error?: any }> {
    try {
        console.log("Uploading trade to Fintekkers:", trade);

        // Validate that symbol is provided
        if (!trade.symbol) {
            return {
                isOk: false,
                error: {
                    code: 'MISSING_SYMBOL',
                    message: 'Trade symbol is required to create or find security'
                }
            };
        }

        // Ensure security exists before creating transaction
        // The symbol will be used as the EXCH_TICKER identifier
        console.log(`Ensuring security exists for symbol: ${trade.symbol}`);
        const security = await getOrCreateSecurity(trade.symbol);

        if (!security || !security.proto) {
            return {
                isOk: false,
                error: {
                    code: 'SECURITY_CREATION_FAILED',
                    message: `Failed to get or create security for symbol: ${trade.symbol}`
                }
            };
        }

        console.log(`Security ensured for symbol: ${trade.symbol}`);

        // Get the portfolio that is loaded upon startup
        // Using the same portfolio name as in +page.server.ts
        const portfolioName = trade.portfolioName || 'Kalshi Portfolio';
        console.log(`Ensuring portfolio exists: ${portfolioName}`);
        const portfolio = await ensurePortfolio(portfolioName);

        if (!portfolio || !portfolio.proto) {
            return {
                isOk: false,
                error: {
                    code: 'PORTFOLIO_CREATION_FAILED',
                    message: `Failed to get or create portfolio: ${portfolioName}`
                }
            };
        }

        console.log(`Portfolio ensured: ${portfolioName}`);

        // Use require() to load CommonJS modules
        const Transaction = require('@fintekkers/ledger-models/node/wrappers/models/transaction/transaction').default;
        // NOTE: this module does not have a default export; it extends `exports` with proto symbols
        const generic_pb = require('@fintekkers/ledger-models/node/fintekkers/models/transaction/transaction_pb');
        const { TransactionTypeProto } = require('@fintekkers/ledger-models/node/fintekkers/models/transaction/transaction_type_pb');
        const { LocalDateProto } = require('@fintekkers/ledger-models/node/fintekkers/models/util/local_date_pb');
        const { PriceProto } = require('@fintekkers/ledger-models/node/fintekkers/models/price/price_pb');
        const { DecimalValueProto } = require('@fintekkers/ledger-models/node/fintekkers/models/util/decimal_value_pb');
        const { UUIDProto } = require('@fintekkers/ledger-models/node/fintekkers/models/util/uuid_pb');
        const { StrategyAllocationProto } = require('@fintekkers/ledger-models/node/fintekkers/models/strategy/strategy_allocation_pb');

        const service = getTransactionService();

        // 1. Create Transaction Proto
        const transactionProto = new generic_pb.TransactionProto();

        // 2. Map Fields
        transactionProto.setObjectClass('Transaction');
        transactionProto.setVersion('0.0.1');
        // Fix: Use correct timestamp proto
        const { ZonedDateTime } = require('@fintekkers/ledger-models/node/wrappers/models/utils/datetime');
        const { UUID } = require('@fintekkers/ledger-models/node/wrappers/models/utils/uuid');

        // UUID
        const uuidProto = UUID.random().toUUIDProto();
        transactionProto.setUuid(uuidProto);

        // Set AsOf timestamp
        const now = ZonedDateTime.now();
        transactionProto.setAsOf(now.toProto());

        // Trade Date (LocalDateProto)
        const tradeDate = new Date(trade.timestamp);
        const localDate = new LocalDateProto();
        localDate.setYear(tradeDate.getFullYear());
        localDate.setMonth(tradeDate.getMonth() + 1);
        localDate.setDay(tradeDate.getDate());
        transactionProto.setTradeDate(localDate);
        transactionProto.setSettlementDate(localDate);
        transactionProto.setTradeName(trade.symbol);

        transactionProto.setSecurity(security.proto);
        transactionProto.setPositionStatus(PositionStatusProto.EXECUTED);

        transactionProto.setPortfolio(portfolio.proto);

        // Create and set an empty StrategyAllocationProto
        const strategyAllocationProto = new StrategyAllocationProto();
        strategyAllocationProto.setObjectClass('StrategyAllocation');
        strategyAllocationProto.setVersion('0.0.1');
        transactionProto.setStrategyAllocation(strategyAllocationProto);

        // Transaction Type
        if (trade.quantity > 0) {
            transactionProto.setTransactionType(TransactionTypeProto.BUY);
        } else {
            transactionProto.setTransactionType(TransactionTypeProto.SELL);
        }

        // Quantity (DecimalValueProto)
        const quantityDecimal = new DecimalValueProto();
        quantityDecimal.setArbitraryPrecisionValue(Math.abs(trade.quantity).toString());
        transactionProto.setQuantity(quantityDecimal);

        // Price (PriceProto wrapping DecimalValueProto)
        const priceDecimal = new DecimalValueProto();
        priceDecimal.setArbitraryPrecisionValue(trade.entry_price.toString());

        const priceProto = new PriceProto();
        priceProto.setPrice(priceDecimal);
        priceProto.setObjectClass('Price');
        priceProto.setVersion('0.0.1');
        priceProto.setAsOf(now.toProto());
        priceProto.setUuid(UUID.random().toUUIDProto());
        priceProto.setSecurity(security.proto);

        transactionProto.setPrice(priceProto);

        // 3. Create Wrapper
        const transactionWrapper = new Transaction(transactionProto);

        //Log the transaction
        console.log("Uploading trade to Fintekkers:", transactionWrapper);

        // 4. Upload
        try {
            const response = await service.createTransaction(transactionWrapper);
            console.log("Fintekkers response:", response);
            return { isOk: true, response };
        } catch (createError: any) {
            // Check if error is INVALID_ARGUMENT (gRPC code 3)
            const isInvalidArgument =
                createError.code === 3 ||
                createError.code === 'INVALID_ARGUMENT' ||
                (createError.message && createError.message.includes('INVALID_ARGUMENT'));

            if (isInvalidArgument) {
                console.error("INVALID_ARGUMENT error received. Calling validateCreateTransaction...");

                try {
                    const { CreateTransactionRequestProto } = require('@fintekkers/ledger-models/node/fintekkers/requests/transaction/create_transaction_request_pb');
                    const createRequest = new CreateTransactionRequestProto();
                    createRequest.setObjectClass("TransactionRequest");
                    createRequest.setVersion("0.0.1");
                    createRequest.setCreateTransactionInput(transactionWrapper.proto);

                    const validationResponse = await service.validateCreateTransaction(createRequest);
                    console.error("Validation errors:", JSON.stringify(validationResponse, null, 2));

                    // Try to extract error messages from the validation response
                    let errorMessage = "Transaction validation failed";
                    if (validationResponse.getErrorsList && validationResponse.getErrorsList()) {
                        const errors = validationResponse.getErrorsList();
                        errorMessage = errors.map((err: any) =>
                            err.getMessage ? err.getMessage() : err.toString()
                        ).join('; ');
                        console.error("Validation error details:", errorMessage);
                    } else if (validationResponse.toString) {
                        errorMessage = validationResponse.toString();
                        console.error("Validation response:", errorMessage);
                    }

                    return {
                        isOk: false,
                        error: {
                            code: 'INVALID_ARGUMENT',
                            message: errorMessage,
                            validationResponse
                        }
                    };
                } catch (validationError) {
                    console.error("Error calling validateCreateTransaction:", validationError);
                    return {
                        isOk: false,
                        error: {
                            code: 'INVALID_ARGUMENT',
                            message: createError.message || 'Invalid argument',
                            validationError
                        }
                    };
                }
            }

            // Re-throw if not INVALID_ARGUMENT
            throw createError;
        }
    } catch (error) {
        console.error("Failed to upload trade to Fintekkers:", error);
        return { isOk: false, error };
    }
}
