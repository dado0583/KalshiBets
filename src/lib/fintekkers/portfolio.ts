import { v5 as uuidv5 } from 'uuid';
import { require, getPortfolioService } from './utils.js';
import { ZonedDateTime } from '@fintekkers/ledger-models/node/wrappers/models/utils/datetime.js';

export async function ensurePortfolio(name: string): Promise<any> {
    try {
        // Use require() to load CommonJS modules
        const Portfolio = require('@fintekkers/ledger-models/node/wrappers/models/portfolio/portfolio').default;
        const { PositionFilter } = require('@fintekkers/ledger-models/node/wrappers/models/position/positionfilter');
        const { FieldProto } = require('@fintekkers/ledger-models/node/fintekkers/models/position/field_pb');
        const { PortfolioProto } = require('@fintekkers/ledger-models/node/fintekkers/models/portfolio/portfolio_pb');
        const { UUIDProto } = require('@fintekkers/ledger-models/node/fintekkers/models/util/uuid_pb');

        const service = getPortfolioService();

        console.log(`Searching for portfolio: ${name}`);
        const filter = new PositionFilter();
        filter.addEqualsFilter(FieldProto.PORTFOLIO_NAME, name);

        const portfolios = await service.searchPortfolio(null as any, filter);
        if (portfolios && portfolios.length > 0) {
            console.log(`Portfolio found: ${name}`);
            return portfolios[0];
        }

        console.log(`Portfolio not found, creating: ${name}`);
        const portfolioProto = new PortfolioProto();
        portfolioProto.setObjectClass('Portfolio');
        portfolioProto.setVersion('0.0.1');
        portfolioProto.setPortfolioName(name);

        const now = ZonedDateTime.now();
        portfolioProto.setAsOf(now.toProto());

        // Deterministic UUID
        const NAMESPACE = '1b671a64-40d5-491e-99b0-da01ff1f3341';
        const deterministicUUID = uuidv5(name, NAMESPACE);

        const uuidProto = new UUIDProto();
        const encoder = new TextEncoder();
        uuidProto.setRawUuid(encoder.encode(deterministicUUID));

        portfolioProto.setUuid(uuidProto);

        // Create
        const response = await service.createPortfolio(portfolioProto);
        console.log("Portfolio created:", response);

        // Return consistent Portfolio wrapper
        const createdPortfolios = response.getPortfolioResponseList();
        if (createdPortfolios && createdPortfolios.length > 0) {
            return new Portfolio(createdPortfolios[0]);
        }

        return new Portfolio(portfolioProto);

    } catch (error) {
        console.error("Failed to ensure portfolio:", error);
        throw error;
    }
}
