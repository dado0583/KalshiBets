
import { uploadTrade, getTransactionsByPortfolio, ensurePortfolio } from '$lib/fintekkers';
import { fail } from '@sveltejs/kit';
import type { Actions } from './$types';

/** @type {import('./$types').PageServerLoad} */
export async function load() {
    const portfolioName = "Kalshi Portfolio";

    try {
        // Ensure portfolio exists (this should be fast)
        const portfolio = await ensurePortfolio(portfolioName);

        // Load all transactions for this portfolio
        // Use a very aggressive timeout to prevent hanging
        // Always use timeout to prevent any hanging issues
        let transactions: any[] = [];
        try {
            // Use a very short timeout for transaction loading to prevent hanging
            const loadPromise = getTransactionsByPortfolio(portfolioName);
            const pageTimeout = new Promise<any[]>((resolve) => {
                setTimeout(() => {
                    console.warn("Transaction load timeout after 5s - returning empty array to prevent hanging");
                    resolve([]);
                }, 5000); // Very short 5 second timeout
            });
            transactions = await Promise.race([loadPromise, pageTimeout]);
        } catch (searchError: any) {
            console.error("Error loading transactions (continuing with empty list):", searchError);
            transactions = [];
        }

        // Transform transactions to a simpler format for the UI
        const trades = transactions.map((txn: any) => {
            const proto = txn.proto;
            const tradeDate = proto.getTradeDate();
            const price = proto.getPrice();
            const quantity = proto.getQuantity();
            const security = proto.getSecurity();

            // Calculate P&L (for now, we'll need to track entry/exit separately)
            // For simplicity, we'll set pl to 0 if we can't calculate it
            const qty = parseFloat(quantity?.getArbitraryPrecisionValue() || '0');
            const priceValue = parseFloat(price?.getPrice()?.getArbitraryPrecisionValue() || '0');
            const isBuy = proto.getTransactionType() === 1; // 1 = BUY, 2 = SELL

            // Format date properly (month is 1-indexed in LocalDateProto)
            let timestamp = new Date().toISOString();
            if (tradeDate) {
                const year = tradeDate.getYear();
                const month = tradeDate.getMonth(); // Already 1-indexed
                const day = tradeDate.getDay();
                timestamp = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}T00:00:00Z`;
            }

            return {
                id: proto.getUuid()?.getRawUuid()?.toString() || '',
                symbol: proto.getTradeName() || security?.getIssuerName() || 'Unknown',
                quantity: qty,
                entry_price: priceValue,
                exit_price: priceValue, // For now, same as entry (we'd need to track separately)
                pl: 0, // P&L calculation would require tracking entry/exit pairs
                timestamp: timestamp,
                transactionType: isBuy ? 'BUY' : 'SELL',
            };
        });

        return {
            portfolioName: portfolio.getPortfolioName(),
            trades: trades
        };
    } catch (e) {
        console.error("Failed to load portfolio and transactions on server:", e);
        return {
            portfolioName: portfolioName,
            trades: []
        };
    }
}

export const actions: Actions = {
    addTrade: async ({ request }) => {
        try {
            const formData = await request.formData();

            const datetime = formData.get('datetime')?.toString() || '';
            const symbol = formData.get('symbol')?.toString() || '';
            const quantity = formData.get('quantity')?.toString() || '';
            const entry_price = formData.get('entry_price')?.toString() || '';
            const exit_price = formData.get('exit_price')?.toString() || '';

            // Validate required fields
            if (!symbol || !quantity || !entry_price || !exit_price) {
                return fail(400, {
                    error: 'Missing required fields',
                    fields: { datetime, symbol, quantity, entry_price, exit_price }
                });
            }

            // Parse values
            const q = parseFloat(quantity);
            const entry = parseFloat(entry_price);
            const exit = parseFloat(exit_price);
            const pl = (exit - entry) * q;
            const ts = datetime
                ? new Date(datetime).toISOString()
                : new Date().toISOString();

            const newTrade = {
                id: `trade_${Date.now()}`,
                symbol: symbol.toUpperCase(),
                quantity: q,
                entry_price: entry,
                exit_price: exit,
                pl,
                timestamp: ts,
            };

            // Call TransactionService via uploadTrade
            const result = await uploadTrade(newTrade);

            if (!result.isOk) {
                return fail(500, {
                    error: 'Failed to add trade',
                    message: result.error?.message || 'Unknown error',
                    fields: { datetime, symbol, quantity, entry_price, exit_price }
                });
            }

            return {
                success: true,
                trade: newTrade
            };
        } catch (error) {
            console.error('Error in addTrade action:', error);
            return fail(500, {
                error: 'Internal server error',
                message: error instanceof Error ? error.message : 'Unknown error'
            });
        }
    }
};
