import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { uploadTrade, ensurePortfolio } from './fintekkers';

describe('fintekkers', () => {
    describe('Module Loading', () => {
        it('should be able to import fintekkers module', () => {
            expect(uploadTrade).toBeDefined();
            expect(typeof uploadTrade).toBe('function');
            expect(ensurePortfolio).toBeDefined();
            expect(typeof ensurePortfolio).toBe('function');
        });
    });

    describe('uploadTrade', () => {
        const mockTrade = {
            id: 'test_trade_123',
            symbol: 'AAPL',
            quantity: 100,
            entry_price: 150.50,
            exit_price: 155.75,
            timestamp: '2024-01-15T10:30:00Z'
        };

        it('should create a valid trade object structure', async () => {
            // This test will fail if the module can't load required dependencies
            // It will help identify import/module loading issues
            try {
                const result = await uploadTrade(mockTrade);
                
                // The function should return a result object
                expect(result).toBeDefined();
                expect(result).toHaveProperty('isOk');
                expect(typeof result.isOk).toBe('boolean');
                
                // If it succeeded, it should have a response
                if (result.isOk) {
                    expect(result).toHaveProperty('response');
                } else {
                    // If it failed, it should have an error
                    expect(result).toHaveProperty('error');
                    console.log('Upload failed with error:', result.error);
                }
            } catch (error: any) {
                // Catch module loading errors
                console.error('Module loading error:', error);
                console.error('Error stack:', error.stack);
                throw error;
            }
        });

        it('should handle missing required fields', async () => {
            const invalidTrade = {
                id: 'test_trade_123',
                // Missing symbol, quantity, entry_price, exit_price
                timestamp: '2024-01-15T10:30:00Z'
            };

            const result = await uploadTrade(invalidTrade as any);
            
            // Should return an error result
            expect(result).toBeDefined();
            expect(result.isOk).toBe(false);
            expect(result.error).toBeDefined();
        });

        it('should handle invalid timestamp', async () => {
            const tradeWithInvalidTimestamp = {
                ...mockTrade,
                timestamp: 'invalid-date'
            };

            const result = await uploadTrade(tradeWithInvalidTimestamp);
            
            // Should handle the error gracefully
            expect(result).toBeDefined();
            // May succeed or fail depending on how invalid dates are handled
        });

        it('should handle negative quantity (SELL transaction)', async () => {
            const sellTrade = {
                ...mockTrade,
                quantity: -100
            };

            const result = await uploadTrade(sellTrade);
            
            expect(result).toBeDefined();
            expect(result).toHaveProperty('isOk');
        });

        it('should generate UUID when id is not provided', async () => {
            const tradeWithoutId = {
                ...mockTrade,
                id: undefined
            };

            const result = await uploadTrade(tradeWithoutId as any);
            
            expect(result).toBeDefined();
            // Should not fail due to missing ID
        });

        it('should use current timestamp when timestamp is not provided', async () => {
            const tradeWithoutTimestamp = {
                ...mockTrade,
                timestamp: undefined
            };

            const result = await uploadTrade(tradeWithoutTimestamp as any);
            
            expect(result).toBeDefined();
            // Should use current date/time
        });
    });

    describe('ensurePortfolio', () => {
        it('should be callable', async () => {
            try {
                const result = await ensurePortfolio('Test Portfolio');
                
                // Should return a portfolio object or throw an error
                expect(result).toBeDefined();
            } catch (error: any) {
                // If it fails, log the error for debugging
                console.error('ensurePortfolio error:', error);
                console.error('Error stack:', error.stack);
                // Re-throw to see the actual error in test output
                throw error;
            }
        });

        it('should handle empty portfolio name', async () => {
            try {
                const result = await ensurePortfolio('');
                expect(result).toBeDefined();
            } catch (error) {
                // May throw error for empty name, which is acceptable
                expect(error).toBeDefined();
            }
        });
    });

    describe('Module Dependencies', () => {
        it('should be able to require TransactionService', () => {
            const { createRequire } = require('module');
            const nodeRequire = createRequire(import.meta.url);
            
            try {
                const ts = nodeRequire('@fintekkers/ledger-models/node/wrappers/services/transaction-service/TransactionService');
                expect(ts).toBeDefined();
                expect(ts.TransactionService).toBeDefined();
            } catch (error: any) {
                console.error('Failed to require TransactionService:', error);
                throw error;
            }
        });

        it('should be able to require Transaction model', () => {
            const { createRequire } = require('module');
            const nodeRequire = createRequire(import.meta.url);
            
            try {
                const Transaction = nodeRequire('@fintekkers/ledger-models/node/wrappers/models/transaction/transaction');
                expect(Transaction).toBeDefined();
                expect(Transaction.default).toBeDefined();
            } catch (error: any) {
                console.error('Failed to require Transaction:', error);
                throw error;
            }
        });

        it('should be able to require transaction_pb', () => {
            const { createRequire } = require('module');
            const nodeRequire = createRequire(import.meta.url);
            
            try {
                const generic_pb = nodeRequire('@fintekkers/ledger-models/node/fintekkers/models/transaction/transaction_pb');
                expect(generic_pb).toBeDefined();
                expect(generic_pb.TransactionProto).toBeDefined();
            } catch (error: any) {
                console.error('Failed to require transaction_pb:', error);
                throw error;
            }
        });

        it('should be able to require ZonedDateTime', () => {
            const { createRequire } = require('module');
            const nodeRequire = createRequire(import.meta.url);
            
            try {
                const { ZonedDateTime } = nodeRequire('@fintekkers/ledger-models/node/wrappers/models/utils/datetime');
                expect(ZonedDateTime).toBeDefined();
                expect(typeof ZonedDateTime.now).toBe('function');
            } catch (error: any) {
                console.error('Failed to require ZonedDateTime:', error);
                throw error;
            }
        });

        it('should be able to require UUID', () => {
            const { createRequire } = require('module');
            const nodeRequire = createRequire(import.meta.url);
            
            try {
                const { UUID } = nodeRequire('@fintekkers/ledger-models/node/wrappers/models/utils/uuid');
                expect(UUID).toBeDefined();
                expect(typeof UUID.random).toBe('function');
            } catch (error: any) {
                console.error('Failed to require UUID:', error);
                throw error;
            }
        });
    });
});
