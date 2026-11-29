import {
    FastifyInstance,
    FastifyRequest,
    FastifyReply
} from 'fastify';
import { verifyToken } from './jwt.js';

export interface QueryParams {
    filter?: any;
    sort?: any;
    limit?: number;
    offset?: number;
}

export interface CrudHandlers<T> {
    getAll?: (query?: QueryParams) => Promise<T[]>;
    getById?: (id: string) => Promise<T | null>;
    create?: (body: any) => Promise<T>;
    update?: (id: string, body: any) => Promise<T | null>;
    delete?: (id: string) => Promise<boolean | { success: boolean; error?: string }>;
}

export interface RouteOptions {
    basePath: string;
    handlers: CrudHandlers<any>;
    auth?: boolean;
    parseQuery?: boolean;
    useUpdatedBy?: boolean;
}

export function parseQueryParams(query: any): QueryParams {
    return {
        filter: query.filter ? JSON.parse(String(query.filter)) : undefined,
        sort: query.sort ? JSON.parse(String(query.sort)) : undefined,
        limit: query.limit ? parseInt(String(query.limit), 10) : undefined,
        offset: query.offset ? parseInt(String(query.offset), 10) : undefined,
    };
}

export function createAuthMiddleware() {
    return async (request: FastifyRequest, reply: FastifyReply) => {
        const authHeader = request.headers.authorization;

        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            reply.code(401).send({ error: 'Unauthorized' });
            return false;
        }

        const token = authHeader.substring(7);
        const verified = verifyToken(token);

        if (!verified) {
            reply.code(401).send({ error: 'Invalid token' });
            return false;
        }

        (request as any).user = verified;
        return true;
    };
}

export function sendJson(reply: FastifyReply, code: number, data: any): void {
    reply.code(code).send(data);
}

export function handleNotFound(reply: FastifyReply, resource: string): void {
    reply.code(404).send({ error: `${resource} not found` });
}

export function sendNotFound(reply: FastifyReply, resource: string): void {
    reply.code(404).send({ error: `${resource} not found` });
}

export function sendError(reply: FastifyReply, code: number, message: string, details?: string): void {
    if (details) {
        reply.code(code).send({ error: message, details });
    } else {
        reply.code(code).send({ error: message });
    }
}

export function injectUpdatedBy(body: any, userId: string): any {
    return { ...body, updatedBy: userId };
}

export function createResourceRoute(app: FastifyInstance, options: RouteOptions): void {
    const { basePath, handlers, auth = false, parseQuery = false, useUpdatedBy = false } = options;
    const authMiddleware = createAuthMiddleware();

    // GET /resource
    if (handlers.getAll) {
        app.get(basePath, async (request: FastifyRequest, reply: FastifyReply): Promise<void> => {
            try {
                if (auth) {
                    const authorized = await authMiddleware(request, reply);
                    if (!authorized) return;
                }

                let query: QueryParams | undefined;
                if (parseQuery) {
                    query = parseQueryParams((request as any).query);
                }

                const results = await handlers.getAll!(query);
                sendJson(reply, 200, results);
            } catch (error: any) {
                sendError(reply, 500, `Failed to retrieve resources`, error.message);
            }
        });
    }

    // POST /resource
    if (handlers.create) {
        app.post(basePath, async (request: FastifyRequest, reply: FastifyReply): Promise<void> => {
            try {
                if (auth) {
                    const authorized = await authMiddleware(request, reply);
                    if (!authorized) return;
                }

                const body = useUpdatedBy && (request as any).user
                    ? injectUpdatedBy(request.body, (request as any).user.id)
                    : request.body;

                const result = await handlers.create!(body);
                sendJson(reply, 201, result);
            } catch (error: any) {
                sendError(reply, 500, 'Failed to create resource');
            }
        });
    }

    // GET /resource/:id
    if (handlers.getById) {
        app.get(`${basePath}/:id`, async (request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply): Promise<void> => {
            try {
                const result = await handlers.getById!(request.params.id);
                if (!result) {
                    return sendNotFound(reply, 'Resource');
                }
                sendJson(reply, 200, result);
            } catch (error: any) {
                sendError(reply, 500, 'Failed to retrieve resource');
            }
        });
    }

    // PUT /resource/:id
    if (handlers.update) {
        app.put(`${basePath}/:id`, async (request: FastifyRequest<{ Params: { id: string }; Body: any }>, reply: FastifyReply): Promise<void> => {
            try {
                if (auth) {
                    const authorized = await authMiddleware(request, reply);
                    if (!authorized) return;
                }

                const body = useUpdatedBy && (request as any).user
                    ? injectUpdatedBy(request.body, (request as any).user.id)
                    : request.body;

                const result = await handlers.update!(request.params.id, body);
                if (!result) {
                    return sendNotFound(reply, 'Resource');
                }
                sendJson(reply, 200, result);
            } catch (error: any) {
                sendError(reply, 500, 'Failed to update resource');
            }
        });
    }

    // DELETE /resource/:id
    if (handlers.delete) {
        app.delete(`${basePath}/:id`, async (request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply): Promise<void> => {
            try {
                if (auth) {
                    const authorized = await authMiddleware(request, reply);
                    if (!authorized) return;
                }

                const result = await handlers.delete!(request.params.id);
                const isSuccess = typeof result === 'boolean' ? result : result?.success;

                if (!isSuccess) {
                    const errorMessage = typeof result === 'object' ? result.error : 'Resource not found';
                    if (errorMessage && (errorMessage.includes('transaction') || errorMessage.includes('actual'))) {
                        return reply.code(400).send({ error: errorMessage });
                    }
                    return sendNotFound(reply, 'Resource');
                }
                reply.code(204).send();
            } catch (error: any) {
                sendError(reply, 500, 'Failed to delete resource');
            }
        });
    }
}