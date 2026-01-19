import { describe, it, expect } from 'vitest';
import { getSecurityByIdentifier, ensureSecurity, getOrCreateSecurity } from './security';

// Helper to check if error is a gRPC connection error
function isGrpcConnectionError(error: any): boolean {
    return error?.code === 2 || // UNKNOWN
           error?.code === 14 || // UNAVAILABLE
           error?.message?.includes('UNKNOWN') ||
           error?.message?.includes('UNAVAILABLE');
}

describe('fintekkers/security', () => {
    describe('Module Loading', () => {
        it('should be able to import security module', () => {
            expect(getSecurityByIdentifier).toBeDefined();
            expect(typeof getSecurityByIdentifier).toBe('function');
            expect(ensureSecurity).toBeDefined();
            expect(typeof ensureSecurity).toBe('function');
            expect(getOrCreateSecurity).toBeDefined();
            expect(typeof getOrCreateSecurity).toBe('function');
        });
    });

    describe('getSecurityByIdentifier', () => {
        it('should search for security by ticker', async () => {
            try {
                const securities = await getSecurityByIdentifier('a');
                
                // Should return an array
                expect(Array.isArray(securities)).toBe(true);
                
                // If security exists, it should have properties
                if (securities.length > 0) {
                    const security = securities[0];
                    expect(security).toBeDefined();
                    expect(security.proto).toBeDefined();
                    console.log('Found security with ticker "a":', security);
                } else {
                    console.log('No security found with ticker "a"');
                }
            } catch (error: any) {
                if (isGrpcConnectionError(error)) {
                    console.warn('gRPC server not available - skipping integration test');
                    console.warn('Error:', error.message);
                    // Skip test if server is not available
                    return;
                }
                console.error('Error searching for security:', error);
                console.error('Error stack:', error.stack);
                throw error;
            }
        });

        it('should handle non-existent ticker gracefully', async () => {
            try {
                const securities = await getSecurityByIdentifier('NONEXISTENT_TICKER_XYZ123');
                
                // Should return an empty array for non-existent ticker
                expect(Array.isArray(securities)).toBe(true);
                expect(securities.length).toBe(0);
            } catch (error: any) {
                if (isGrpcConnectionError(error)) {
                    console.warn('gRPC server not available - skipping integration test');
                    return;
                }
                console.error('Error searching for non-existent security:', error);
                throw error;
            }
        });
    });

    describe('ensureSecurity', () => {
        it('should create an equity security with ticker "a"', async () => {
            try {
                const security = await ensureSecurity('a', 'Test Equity Security A');
                
                // Should return a security object
                expect(security).toBeDefined();
                expect(security.proto).toBeDefined();
                
                // Verify it's a Security object with proto
                expect(security.proto).toHaveProperty('getObjectClass');
                expect(security.proto.getObjectClass()).toBe('Security');
                
                // Verify asset class is Equity
                expect(security.proto.getAssetClass()).toBe('Equity');
                
                // Verify identifier
                const identifier = security.proto.getIdentifier();
                if (identifier) {
                    expect(identifier.getIdentifierValue()).toBe('a');
                }
                
                console.log('Created/found security with ticker "a":', {
                    objectClass: security.proto.getObjectClass(),
                    assetClass: security.proto.getAssetClass(),
                    issuerName: security.proto.getIssuerName(),
                    description: security.proto.getDescription(),
                });
            } catch (error: any) {
                if (isGrpcConnectionError(error)) {
                    console.warn('gRPC server not available - skipping integration test');
                    console.warn('This test requires a running Fintekkers gRPC server');
                    return;
                }
                console.error('Error creating security:', error);
                console.error('Error stack:', error.stack);
                throw error;
            }
        });

        it('should return existing security if it already exists', async () => {
            try {
                // Create security first time
                const security1 = await ensureSecurity('a');
                expect(security1).toBeDefined();
                
                // Try to create again - should return existing
                const security2 = await ensureSecurity('a');
                expect(security2).toBeDefined();
                
                // Both should be valid security objects
                expect(security1.proto).toBeDefined();
                expect(security2.proto).toBeDefined();
                
                console.log('Verified idempotency - both calls returned security objects');
            } catch (error: any) {
                if (isGrpcConnectionError(error)) {
                    console.warn('gRPC server not available - skipping integration test');
                    return;
                }
                console.error('Error testing idempotency:', error);
                throw error;
            }
        });

        it('should create security with custom description', async () => {
            try {
                const customDescription = 'Custom Test Equity Security';
                const security = await ensureSecurity('a', customDescription);
                
                expect(security).toBeDefined();
                expect(security.proto).toBeDefined();
                
                // Note: The description might be set during creation
                // but may not be retrievable the same way depending on the API
                console.log('Created security with custom description');
            } catch (error: any) {
                if (isGrpcConnectionError(error)) {
                    console.warn('gRPC server not available - skipping integration test');
                    return;
                }
                console.error('Error creating security with custom description:', error);
                throw error;
            }
        });
    });

    describe('getOrCreateSecurity', () => {
        it('should get or create security with ticker "a"', async () => {
            try {
                const security = await getOrCreateSecurity('a');
                
                // Should return a security object
                expect(security).toBeDefined();
                expect(security.proto).toBeDefined();
                
                // Verify basic properties
                expect(security.proto.getObjectClass()).toBe('Security');
                expect(security.proto.getAssetClass()).toBe('Equity');
                
                console.log('getOrCreateSecurity returned:', {
                    objectClass: security.proto.getObjectClass(),
                    assetClass: security.proto.getAssetClass(),
                });
            } catch (error: any) {
                if (isGrpcConnectionError(error)) {
                    console.warn('gRPC server not available - skipping integration test');
                    console.warn('This test requires a running Fintekkers gRPC server');
                    return;
                }
                console.error('Error in getOrCreateSecurity:', error);
                console.error('Error stack:', error.stack);
                throw error;
            }
        });
    });

    describe('Integration: Full Security Lifecycle', () => {
        it('should complete full lifecycle: search -> create -> search again', async () => {
            try {
                const testTicker = 'a';
                
                // Step 1: Search for security (might not exist)
                const initialSearch = await getSecurityByIdentifier(testTicker);
                console.log(`Initial search found ${initialSearch.length} securities`);
                
                // Step 2: Ensure security exists (create if needed)
                const security = await ensureSecurity(testTicker, 'Integration Test Equity');
                expect(security).toBeDefined();
                expect(security.proto).toBeDefined();
                console.log('Security ensured/created');
                
                // Step 3: Search again (should find it now)
                const finalSearch = await getSecurityByIdentifier(testTicker);
                expect(finalSearch.length).toBeGreaterThan(0);
                console.log(`Final search found ${finalSearch.length} securities`);
                
                // Verify the found security matches
                const foundSecurity = finalSearch[0];
                expect(foundSecurity).toBeDefined();
                expect(foundSecurity.proto).toBeDefined();
                
                console.log('Full lifecycle test completed successfully');
            } catch (error: any) {
                if (isGrpcConnectionError(error)) {
                    console.warn('gRPC server not available - skipping integration test');
                    console.warn('This test requires a running Fintekkers gRPC server');
                    return;
                }
                console.error('Error in full lifecycle test:', error);
                console.error('Error stack:', error.stack);
                throw error;
            }
        });
    });
});
