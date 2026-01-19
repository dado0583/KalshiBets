
// Temporarily commented out for dev server compatibility
// The production build works fine with this import
// import { ensurePortfolio } from '$lib/fintekkers';
import { uploadTrade } from '$lib/fintekkers';
import { fail } from '@sveltejs/kit';
import type { Actions } from './$types';

/** @type {import('./$types').PageServerLoad} */
export async function load() {
    // try {
    //     const portfolio = await ensurePortfolio("Kalshi Portfolio");
    //     return {
    //         portfolioName: portfolio.getPortfolioName()
    //     };
    // } catch (e) {
    //     console.error("Failed to load portfolio on server:", e);
    return {
        portfolioName: "Kalshi Portfolio"
    };
    // }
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
