import {
    FastifyInstance,
    FastifyRequest,
    FastifyReply
} from 'fastify';
import {
    getUserById,
    getAllUsers,
    createUser,
    updateUser,
    deleteUser,
    updateUserMainInfo,
    updateUserBankInfo,
    updateUserDeposit,
    UpdateUserMainInfoRequest,
    UpdateUserBankInfoRequest,
    UpdateUserDepositRequest
} from '../controller/user.js';
import { createResourceRoute, createAuthMiddleware } from '../utils/api.js';

const userRoute = async (app: FastifyInstance): Promise<void> => {
    const basePath = '/user';
    const handlers = {
        getAll: getAllUsers,
        getById: getUserById,
        create: createUser,
        update: updateUser,
        delete: deleteUser
    };

    createResourceRoute(app, {
        basePath,
        handlers,
        auth: true,
        useUpdatedBy: false
    });

    app.put(`${basePath}/:id/info`, async (request: FastifyRequest<{ Params: { id: string }; Body: UpdateUserMainInfoRequest }>, reply: FastifyReply): Promise<void> => {
        try {
            const auth = createAuthMiddleware();
            const authorized = await auth(request, reply);
            if (!authorized) return;

            const user = await updateUserMainInfo(request.params.id, request.body);
            if (!user) {
                return reply.code(404).send({ error: 'User not found' });
            }
            reply.code(200).send(user);
        } catch (error) {
            reply.code(500).send({ error: 'Failed to update user main info' });
        }
    });

    app.put(`${basePath}/:id/bank`, async (request: FastifyRequest<{ Params: { id: string }; Body: UpdateUserBankInfoRequest }>, reply: FastifyReply): Promise<void> => {
        try {
            const auth = createAuthMiddleware();
            const authorized = await auth(request, reply);
            if (!authorized) return;

            const user = await updateUserBankInfo(request.params.id, request.body);
            if (!user) {
                return reply.code(404).send({ error: 'User not found' });
            }
            reply.code(200).send(user);
        } catch (error) {
            reply.code(500).send({ error: 'Failed to update user bank info' });
        }
    });

    app.put(`${basePath}/:id/deposit`, async (request: FastifyRequest<{ Params: { id: string }; Body: UpdateUserDepositRequest }>, reply: FastifyReply): Promise<void> => {
        try {
            const auth = createAuthMiddleware();
            const authorized = await auth(request, reply);
            if (!authorized) return;

            const user = await updateUserDeposit(request.params.id, request.body);
            if (!user) {
                return reply.code(404).send({ error: 'User not found' });
            }
            reply.code(200).send(user);
        } catch (error) {
            reply.code(500).send({ error: 'Failed to update user deposit info' });
        }
    });
};

export default userRoute;