import {
    FastifyInstance,
    FastifyRequest,
    FastifyReply
} from 'fastify';
import {
    getTransactionById,
    getAllTransactions,
    createTransaction,
    updateTransaction,
    deleteTransaction
} from '../controller/transaction.js';
import { createResourceRoute, createAuthMiddleware } from '../utils/api.js';
import { Transaction } from '../model/transaction.js';

const transactionRoute = async (app: FastifyInstance): Promise<void> => {
    const basePath = '/transaction';
    const handlers = {
        getAll: getAllTransactions,
        getById: getTransactionById,
        create: createTransaction,
        update: updateTransaction,
        delete: deleteTransaction
    };

    createResourceRoute(app, {
        basePath,
        handlers,
        auth: true,
        parseQuery: true,
        useUpdatedBy: true
    });

    app.put(`${basePath}/bulk-position`, async (request: FastifyRequest<{ Body: { projectId: string; positions: string[] } }>, reply: FastifyReply): Promise<void> => {
        try {
            const auth = createAuthMiddleware();
            const authorized = await auth(request, reply);
            if (!authorized) return;

            const { projectId, positions } = request.body;

            if (!projectId || !Array.isArray(positions)) {
                return reply.code(400).send({ error: 'Invalid request: projectId and positions are required' });
            }

            const updates = positions.map((id: string, index: number) => ({
                updateOne: { filter: { _id: id }, update: { $set: { position: index } } }
            }));

            await Transaction.bulkWrite(updates);
            reply.code(200).send({ success: true, count: updates.length });
        } catch (error) {
            reply.code(500).send({ error: 'Failed to update transaction positions' });
        }
    });
};

export default transactionRoute;