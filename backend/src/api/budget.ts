import {
    FastifyInstance,
    FastifyRequest,
    FastifyReply
} from 'fastify';
import {
    getBudgetById,
    getAllBudgets,
    createBudget,
    updateBudget,
    deleteBudget,
    registerActual,
    registerToTransaction,
    RegisterActualRequest,
    RegisterToTransactionRequest
} from '../controller/budget.js';
import { createResourceRoute, createAuthMiddleware, injectUpdatedBy } from '../utils/api.js';

const budgetRoute = async (app: FastifyInstance): Promise<void> => {
    const basePath = '/budget';
    const handlers = {
        getAll: getAllBudgets,
        getById: getBudgetById,
        create: createBudget,
        update: updateBudget,
        delete: deleteBudget
    };

    createResourceRoute(app, {
        basePath,
        handlers,
        auth: true,
        parseQuery: true,
        useUpdatedBy: true
    });

    app.post(`${basePath}/registeractual`, async (request: FastifyRequest<{ Body: RegisterActualRequest }>, reply: FastifyReply): Promise<void> => {
        try {
            const auth = createAuthMiddleware();
            const authorized = await auth(request, reply);
            if (!authorized) return;

            const user = (request as any).user;
            const body = injectUpdatedBy(request.body, user.id);
            const actual = await registerActual(body);
            reply.code(201).send(actual);
        } catch (error: any) {
            const errorMessage = error?.message || 'Failed to register actual';
            reply.code(500).send({ error: errorMessage });
        }
    });

    app.post(`${basePath}/registerToTransaction`, async (request: FastifyRequest<{ Body: RegisterToTransactionRequest }>, reply: FastifyReply): Promise<void> => {
        try {
            const auth = createAuthMiddleware();
            const authorized = await auth(request, reply);
            if (!authorized) return;

            const user = (request as any).user;
            const body = injectUpdatedBy(request.body, user.id);
            const result = await registerToTransaction(body);
            reply.code(201).send(result);
        } catch (error: any) {
            const errorMessage = error?.message || 'Failed to register to transaction';
            reply.code(500).send({ error: errorMessage });
        }
    });
};

export default budgetRoute;