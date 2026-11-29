import {
    FastifyInstance
} from 'fastify';
import {
    getProjectById,
    getAllProjects,
    createProject,
    updateProject,
    deleteProject
} from '../controller/project.js';
import { createResourceRoute } from '../utils/api.js';

const projectRoute = async (app: FastifyInstance): Promise<void> => {
    const basePath = '/project';
    const handlers = {
        getAll: getAllProjects,
        getById: getProjectById,
        create: createProject,
        update: updateProject,
        delete: deleteProject
    };

    createResourceRoute(app, {
        basePath,
        handlers,
        auth: true,
        parseQuery: true,
        useUpdatedBy: true
    });
};

export default projectRoute;