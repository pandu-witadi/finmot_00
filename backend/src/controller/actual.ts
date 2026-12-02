import { Actual } from '../model/actual.js';
import { Budget } from '../model/budget.js';
import { Project } from '../model/project.js';
import { Transaction } from '../model/transaction.js';
import mongoose from 'mongoose';

async function calculateAmountFromActuals(actualIds: mongoose.Types.ObjectId[]): Promise<number> {
    if (actualIds.length === 0) return 0;
    const actuals = await Actual.find({ _id: { $in: actualIds } });
    return actuals.reduce((sum, a) => sum + a.amount, 0);
}

export interface ActualResponse {
    id: string;
    name: string;
    note?: string;
    tags: string[];
    active: boolean;
    type: 'income' | 'expense';
    amount: number;
    project: string;
    budget: string;
    transaction: string | null;
    exDate: Date;
    assignedTo: string | null;
    updatedAt: Date;
    updatedBy: string;
    createdAt: Date;
    done: boolean;
}

export interface CreateActualRequest {
    name: string;
    note?: string;
    tags?: string[];
    active?: boolean;
    type: 'income' | 'expense';
    amount: number;
    project: string;
    budget: string;
    transaction?: string;
    exDate: Date;
    assignedTo?: string;
    updatedBy?: string;
}

export interface UpdateActualRequest {
    name?: string;
    note?: string;
    tags?: string[];
    active?: boolean;
    type?: 'income' | 'expense';
    amount?: number;
    project?: string;
    budget?: string;
    transaction?: string;
    exDate?: Date;
    assignedTo?: string;
    updatedBy?: string;
    done?: boolean;
}

export interface ActualFilter {
    project?: string;
    active?: boolean;
    type?: 'income' | 'expense';
    budget?: string;
    transaction?: string;
    tags?: string[];
    search?: string;
}

export interface ActualSort {
    field?: 'name' | 'amount' | 'createdAt';
    order?: 'asc' | 'desc';
}

export interface GetActualsQuery {
    filter?: ActualFilter;
    sort?: ActualSort;
    limit?: number;
    offset?: number;
}

function actualToResponse(actual: any): ActualResponse {
    return {
        id: actual._id.toString(),
        name: actual.name,
        note: actual.note,
        tags: actual.tags,
        active: actual.active,
        type: actual.type,
        amount: actual.amount,
        project: actual.project.toString(),
        budget: actual.budget.toString(),
        transaction: actual.transaction ? actual.transaction.toString() : null,
        exDate: actual.exDate,
        assignedTo: actual.assignedTo ? actual.assignedTo.toString() : null,
        updatedAt: actual.updatedAt,
        updatedBy: actual.updatedBy.toString(),
        createdAt: actual.createdAt,
        done: actual.done ?? false,
    };
}

export async function getActualById(id: string): Promise<ActualResponse | null> {
    const actual = await Actual.findById(id);
    if (!actual) {
        return null;
    }
    return actualToResponse(actual);
}

export async function getAllActuals(query?: GetActualsQuery): Promise<ActualResponse[]> {
    const { filter, sort, limit, offset } = query || {};

    const mongoQuery: any = {};

    if (filter) {
        if (filter.project !== undefined) {
            mongoQuery.project = new mongoose.Types.ObjectId(filter.project);
        }

        if (filter.active !== undefined) {
            mongoQuery.active = filter.active;
        }

        if (filter.type !== undefined) {
            mongoQuery.type = filter.type;
        }

        if (filter.budget !== undefined) {
            mongoQuery.budget = new mongoose.Types.ObjectId(filter.budget);
        }

        if (filter.tags && filter.tags.length > 0) {
            mongoQuery.tags = { $in: filter.tags };
        }

        if (filter.transaction !== undefined) {
            mongoQuery.transaction = new mongoose.Types.ObjectId(filter.transaction);
        }

        if (filter.search) {
            const searchRegex = new RegExp(filter.search, 'i');
            mongoQuery.$or = [
                { name: searchRegex },
            ];
        }
    }

    const sortField = sort?.field || 'createdAt';
    const sortOrder = sort?.order === 'asc' ? 1 : -1;

    const actualsQuery = Actual.find(mongoQuery)
        .sort({ [sortField]: sortOrder });

    if (offset !== undefined && offset > 0) {
        actualsQuery.skip(offset);
    }

    if (limit !== undefined && limit > 0) {
        actualsQuery.limit(limit);
    }

    const actuals = await actualsQuery;
    return actuals.map(actualToResponse);
}

export async function createActual(body: CreateActualRequest): Promise<ActualResponse> {
    const transaction = body.transaction && body.transaction !== '' 
        ? new mongoose.Types.ObjectId(body.transaction)
        : null;
    const actual = new Actual({
        name: body.name.trim(),
        note: body.note,
        tags: body.tags ?? [],
        active: body.active ?? true,
        type: body.type,
        amount: body.amount,
        project: new mongoose.Types.ObjectId(body.project),
        budget: new mongoose.Types.ObjectId(body.budget),
        transaction: transaction,
        assignedTo: body.assignedTo ? new mongoose.Types.ObjectId(body.assignedTo) : null,
        exDate: body.exDate,
        updatedAt: new Date(),
        updatedBy: new mongoose.Types.ObjectId(body.updatedBy),
    });
    await actual.save();

    // Add actual ID to project's arrActual
    await Project.findByIdAndUpdate(body.project, {
        $push: { arrActual: actual._id }
    });

    // If transaction is provided, add to transaction's arrActual and recalculate amount
    if (transaction) {
        await Transaction.findByIdAndUpdate(transaction, {
            $push: { arrActual: actual._id }
        });
        
        const transactionDoc = await Transaction.findById(transaction);
        if (transactionDoc && transactionDoc.arrActual && transactionDoc.arrActual.length > 0) {
            const actualIds = transactionDoc.arrActual.map((a: any) => new mongoose.Types.ObjectId(a));
            const newAmount = await calculateAmountFromActuals(actualIds);
            await Transaction.findByIdAndUpdate(transaction, {
                $set: { amount: newAmount }
            });
        }
    }

    return actualToResponse(actual);
}

export async function updateActual(id: string, body: UpdateActualRequest): Promise<ActualResponse | null> {
    const updateFields: any = {
        updatedAt: new Date()
    };

    if (body.name !== undefined) {
        updateFields.name = body.name.trim();
    }

    if (body.tags !== undefined) {
        updateFields.tags = body.tags;
    }

    if (body.active !== undefined) {
        updateFields.active = body.active;
    }

    if (body.type !== undefined) {
        updateFields.type = body.type;
    }

    if (body.amount !== undefined) {
        updateFields.amount = body.amount;
    }

    if (body.project !== undefined) {
        updateFields.project = new mongoose.Types.ObjectId(body.project);
    }

    if (body.budget !== undefined) {
        updateFields.budget = new mongoose.Types.ObjectId(body.budget);
    }

    if (body.transaction !== undefined && body.transaction !== '' && body.transaction !== null) {
        updateFields.transaction = new mongoose.Types.ObjectId(body.transaction);
    } else {
        updateFields.transaction = null;
    }

    if (body.exDate !== undefined) {
        updateFields.exDate = body.exDate;
    }

    if (body.assignedTo !== undefined) {
        updateFields.assignedTo = body.assignedTo === null ? null : new mongoose.Types.ObjectId(body.assignedTo);
    }

    if (body.updatedBy !== undefined) {
        updateFields.updatedBy = new mongoose.Types.ObjectId(body.updatedBy);
    }

    if (body.note !== undefined) {
        updateFields.note = body.note;
    }

    if (body.done !== undefined) {
        updateFields.done = body.done;
    }

    const actual = await Actual.findByIdAndUpdate(
        id,
        { $set: updateFields },
        { new: true }
    );

    if (!actual) {
        return null;
    }

    // Step 2: Handle transaction linkage changes - recalculate transaction.amount
    // Check if transaction field changed
    const transactionChanged = body.transaction !== undefined && 
        body.transaction !== '' && 
        body.transaction !== null;
    const wasLinked = actual.transaction !== null;

    if (transactionChanged && body.transaction !== null) {
        // Register actual to transaction - add to arrActual and recalculate amount
        const newTransactionId = new mongoose.Types.ObjectId(body.transaction);
        await Transaction.findByIdAndUpdate(newTransactionId, {
            $push: { arrActual: id }
        });
        
        // Recalculate transaction.amount from all connected actuals
        const transaction = await Transaction.findById(newTransactionId);
        if (transaction && transaction.arrActual && transaction.arrActual.length > 0) {
            const actualIds = transaction.arrActual.map((a: any) => new mongoose.Types.ObjectId(a));
            const newAmount = await calculateAmountFromActuals(actualIds);
            await Transaction.findByIdAndUpdate(newTransactionId, {
                $set: { amount: newAmount }
            });
        }
    } else if (transactionChanged && body.transaction === null && wasLinked) {
        // Unregister actual from transaction - remove from arrActual and recalculate amount
        await Transaction.findByIdAndUpdate(actual.transaction, {
            $pull: { arrActual: id }
        });
        
        // Recalculate transaction.amount from remaining actuals
        const transaction = await Transaction.findById(actual.transaction);
        if (transaction && transaction.arrActual && transaction.arrActual.length > 0) {
            const actualIds = transaction.arrActual.map((a: any) => new mongoose.Types.ObjectId(a));
            const newAmount = await calculateAmountFromActuals(actualIds);
            await Transaction.findByIdAndUpdate(actual.transaction, {
                $set: { amount: newAmount }
            });
        }
    }

    return actualToResponse(actual);
}

export interface CloneToTransactionRequest {
    actualId: string;
    transactionName: string;
    updatedBy: string;
}

export async function cloneToTransaction(body: CloneToTransactionRequest): Promise<{actual: ActualResponse, transaction: any}> {
    const actual = await Actual.findById(body.actualId);
    if (!actual) {
        throw new Error('Actual not found');
    }

    // Step 1: Clone actual to transaction - calculate transaction.amount from actual
    // Creates new transaction and adds actual to arrActual, then calculates amount
    const transaction = new Transaction({
        name: body.transactionName.trim() || actual.name,
        tags: [...actual.tags],
        type: actual.type,
        amount: actual.amount || 0,
        amountPaid: actual.amount || 0,
        project: actual.project,
        exDate: actual.exDate || new Date(),
        assignedTo: actual.assignedTo || undefined,
        updatedBy: body.updatedBy as any,
    });
    await transaction.save();

    // Add transaction ID to project's arrTransaction
    await Project.findByIdAndUpdate(actual.project, {
        $push: { arrTransaction: transaction._id }
    });

    // Update actual's transaction field to point to the new transaction
    actual.transaction = transaction._id as any;
    await actual.save();

    // Add actual ID to transaction's arrActual
    await Transaction.findByIdAndUpdate(transaction._id as any, {
        $push: { arrActual: actual._id as any }
    });

    // Recalculate transaction.amount from actuals in arrActual
    const newAmount = await calculateAmountFromActuals([actual._id as any]);
    await Transaction.findByIdAndUpdate(transaction._id as any, {
        $set: { amount: newAmount }
    });

    // Reload transaction with populated actuals
    const savedTransaction = await Transaction.findById(transaction._id).populate('arrActual');
    if (!savedTransaction) {
        throw new Error('Transaction not found after save');
    }

    return {
        actual: actualToResponse(actual),
        transaction: {
            id: savedTransaction._id.toString(),
            name: savedTransaction.name,
            tags: savedTransaction.tags,
            type: savedTransaction.type,
            amount: savedTransaction.amount,
            amountPaid: savedTransaction.amountPaid,
            project: savedTransaction.project.toString(),
            arrActual: savedTransaction.arrActual.map((a: any) => a._id.toString()),
            exDate: savedTransaction.exDate,
            assignedTo: savedTransaction.assignedTo ? savedTransaction.assignedTo.toString() : null,
            updatedBy: savedTransaction.updatedBy.toString(),
            createdAt: savedTransaction.createdAt,
        },
    };
}

export async function deleteActual(id: string): Promise<{ success: boolean; error?: string }> {
    const actual = await Actual.findById(id);
    if (!actual) {
        return { success: false, error: 'Actual not found' };
    }

    // Check if actual has a transaction connected
    const hasTransaction = actual.transaction !== null;
    if (hasTransaction) {
        return { success: false, error: 'Cannot delete actual: a transaction is connected to it' };
    }

    // Remove actual ID from budget's arrActual
    if (actual.budget) {
        await Budget.findByIdAndUpdate(actual.budget, {
            $pull: { arrActual: id }
        });
    }

    // Remove actual ID from project's arrActual
    if (actual.project) {
        await Project.findByIdAndUpdate(actual.project, {
            $pull: { arrActual: id }
        });
    }

    const result = await Actual.findByIdAndDelete(id);
    return { success: result !== null };
}