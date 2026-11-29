import {
    FastifyInstance,
    FastifyRequest,
    FastifyReply
} from 'fastify';
import {
    getActualById,
    getAllActuals,
    createActual,
    updateActual,
    deleteActual,
    cloneToTransaction,
    CloneToTransactionRequest
} from '../controller/actual.js';
import { createResourceRoute, createAuthMiddleware, injectUpdatedBy } from '../utils/api.js';

const actualRoute = async (app: FastifyInstance): Promise<void> => {
    const basePath = '/actual';
    const handlers = {
        getAll: getAllActuals,
        getById: getActualById,
        create: createActual,
        update: updateActual,
        delete: deleteActual
    };

    createResourceRoute(app, {
        basePath,
        handlers,
        auth: true,
        parseQuery: true,
        useUpdatedBy: true
    });

    app.post(`${basePath}/clonetotransaction`, async (request: FastifyRequest<{ Body: CloneToTransactionRequest }>, reply: FastifyReply): Promise<void> => {
        try {
            const auth = createAuthMiddleware();
            const authorized = await auth(request, reply);
            if (!authorized) return;

            const user = (request as any).user;
            const body = injectUpdatedBy(request.body, user.id);
            const result = await cloneToTransaction(body);
            reply.code(201).send(result);
        } catch (error: any) {
            console.error('Failed to clone actual to transaction:', error);
            reply.code(500).send({ error: error.message || 'Failed to clone actual to transaction' });
        }
    });
};

export default actualRoute;