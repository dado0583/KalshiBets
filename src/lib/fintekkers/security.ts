import { require, getSecurityService } from './utils.js';

import Security from "@fintekkers/ledger-models/node/wrappers/models/security/security";

/**
 * Search for a security by identifier (e.g., ticker symbol)
 * @param identifier - The identifier value (e.g., "AAPL", "MSFT")
 * @param identifierType - The type of identifier (defaults to TICKER)
 * @returns Array of matching Security objects
 */
export async function getSecurityByIdentifier(
    ticker: string
): Promise<any[]> {
    try {
        const { PositionFilter } = require('@fintekkers/ledger-models/node/wrappers/models/position/positionfilter');
        const { FieldProto } = require('@fintekkers/ledger-models/node/fintekkers/models/position/field_pb');
        const { IdentifierProto } = require('@fintekkers/ledger-models/node/fintekkers/models/security/identifier/identifier_pb');
        const { IdentifierTypeProto } = require('@fintekkers/ledger-models/node/fintekkers/models/security/identifier/identifier_type_pb');
        const { ZonedDateTime } = require('@fintekkers/ledger-models/node/wrappers/models/utils/datetime');
        const { Identifier } = require('@fintekkers/ledger-models/node/wrappers/models/security/identifier');

        const service = getSecurityService();
        const now = ZonedDateTime.now();

        const identifierProto = new IdentifierProto();
        identifierProto.setIdentifierType(IdentifierTypeProto.EXCH_TICKER);
        identifierProto.setIdentifierValue(ticker);
        const identifier = new Identifier(identifierProto);

        // Create position filter to search by identifier
        const filter = new PositionFilter();
        filter.addEqualsFilter(FieldProto.IDENTIFIER, identifier);

        // Search for securities
        const securities = await service.searchSecurity(now.toProto(), filter);
        return securities || [];
    } catch (error) {
        console.error(`Failed to search for security with identifier ${ticker}:`, error);
        throw error;
    }
}

/**
 * Create a simple equity security if it doesn't exist
 * @param symbol - The ticker symbol (e.g., "AAPL")
 * @param description - Optional description (defaults to symbol name)
 * @returns The created or existing Security
 */
export async function ensureSecurity(
    symbol: string,
    description?: string
): Promise<Security> {
    try {
        // First, try to find existing security
        const existingSecurities = await getSecurityByIdentifier(symbol);

        if (existingSecurities && existingSecurities.length > 0) {
            console.log(`Security found: ${symbol}`);
            return existingSecurities[0] as Security;
        }

        console.log(`Security not found, creating: ${symbol}`);

        // Create a new security
        const { SecurityProto } = require('@fintekkers/ledger-models/node/fintekkers/models/security/security_pb');
        const { IdentifierProto } = require('@fintekkers/ledger-models/node/fintekkers/models/security/identifier/identifier_pb');
        const { IdentifierTypeProto } = require('@fintekkers/ledger-models/node/fintekkers/models/security/identifier/identifier_type_pb');
        const { UUID } = require('@fintekkers/ledger-models/node/wrappers/models/utils/uuid');
        const { ZonedDateTime } = require('@fintekkers/ledger-models/node/wrappers/models/utils/datetime');
        const { PositionFilter } = require('@fintekkers/ledger-models/node/wrappers/models/position/positionfilter');
        const { FieldProto } = require('@fintekkers/ledger-models/node/fintekkers/models/position/field_pb');

        const service = getSecurityService();
        const now = ZonedDateTime.now();

        // Get USD cash security for settlement currency
        const cashFilter = new PositionFilter();
        cashFilter.addEqualsFilter(FieldProto.ASSET_CLASS, 'Cash');
        const cashSecurities = await service.searchSecurity(now.toProto(), cashFilter);
        const usdSecurity = cashSecurities && cashSecurities.length > 0 ? cashSecurities[0] : null;

        if (!usdSecurity) {
            throw new Error('USD cash security not found. Cannot create security without settlement currency.');
        }

        // Create security proto
        const securityProto = new SecurityProto();
        securityProto.setObjectClass('Security');
        securityProto.setVersion('0.0.1');
        securityProto.setUuid(UUID.random().toUUIDProto());
        securityProto.setAsOf(now.toProto());
        securityProto.setAssetClass('Equity');
        securityProto.setIssuerName(symbol);
        securityProto.setDescription(description || `${symbol} Stock`);
        securityProto.setSettlementCurrency(usdSecurity.proto);

        // Add identifier
        const identifierProto = new IdentifierProto();
        identifierProto.setIdentifierValue(symbol);
        identifierProto.setIdentifierType(IdentifierTypeProto.EXCH_TICKER);
        securityProto.setIdentifier(identifierProto);

        // Create the security
        const response = await service.createSecurity(securityProto);
        console.log(`Security created: ${symbol}`);

        // Return the created security
        if (response.getSecurityResponse) {
            return new Security(response.getSecurityResponse());
        }

        return new Security(securityProto);
    } catch (error) {
        console.error(`Failed to ensure security ${symbol}:`, error);
        throw error;
    }
}

/**
 * Get or create a security by symbol (convenience function)
 * This is the main function to use when creating transactions
 * @param symbol - The ticker symbol
 * @returns The Security object
 */
export async function getOrCreateSecurity(symbol: string): Promise<Security> {
    return ensureSecurity(symbol);
}
