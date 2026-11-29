import {
    FastifyInstance
} from 'fastify';
import {
    getHeaderById,
    getAllHeaders,
    createHeader,
    updateHeader,
    deleteHeader
} from '../controller/header.js';
import { createResourceRoute } from '../utils/api.js';

const headerRoute = async (app: FastifyInstance): Promise<void> => {
    const basePath = '/budgetHeader';
    const handlers = {
        getAll: getAllHeaders,
        getById: getHeaderById,
        create: createHeader,
        update: updateHeader,
        delete: deleteHeader
    };

    createResourceRoute(app, {
        basePath,
        handlers,
        auth: true,
        parseQuery: true,
        useUpdatedBy: true
    });
};

export default headerRoute;