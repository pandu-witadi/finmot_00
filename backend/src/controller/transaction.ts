import { Transaction } from '../model/transaction.js';
import { Actual } from '../model/actual.js';
import { Project } from '../model/project.js';
import mongoose from 'mongoose';

async function calculateAmountFromActuals(actualIds: mongoose.Types.ObjectId[]): Promise<number> {
    if (actualIds.length === 0) return 0;
    const actuals = await Actual.find({ _id: { $in: actualIds } });
    return actuals.reduce((sum, a) => sum + a.amount, 0);
}

export interface TransactionResponse {
    id: string;
    name: string;
    tags: string[];
    active: boolean;
    type: 'income' | 'expense';
    amount: number;
    amountPaid: number;
    project: string;
    arrActual: string[];
    exDate: Date;
    assignedTo: string | null;
    position: number;
    updatedBy: string;
    createdAt: Date;
    updatedAt: Date;
    done: boolean;
}

export interface CreateTransactionRequest {
    name: string;
    tags?: string[];
    active?: boolean;
    type: 'income' | 'expense';
    amount: number;
    amountPaid?: number;
    project: string;
    arrActual?: string[];
    exDate: Date;
    assignedTo?: string;
    position?: number;
    updatedBy?: string;
}

export interface UpdateTransactionRequest {
    name?: string;
    tags?: string[];
    note?: string;
    type?: 'income' | 'expense';
    amount?: number;
    amountPaid?: number;
    project?: string;
    arrActual?: string[];
    exDate?: Date;
    assignedTo?: string;
    position?: number;
    updatedBy?: string;
    done?: boolean;
}

export interface TransactionFilter {
    project?: string;
    active?: boolean;
    type?: 'income' | 'expense';
    tags?: string[];
    search?: string;
}

export interface TransactionSort {
    field?: 'name' | 'amount' | 'createdAt' | 'position';
    order?: 'asc' | 'desc';
}

export interface GetTransactionsQuery {
    filter?: TransactionFilter;
    sort?: TransactionSort;
    limit?: number;
    offset?: number;
}

function transactionToResponse(transaction: any): TransactionResponse {
    const actuals = Array.isArray(transaction.arrActual) ? transaction.arrActual : [];
    return {
        id: transaction._id.toString(),
        name: transaction.name,
        tags: transaction.tags,
        active: transaction.active,
        type: transaction.type,
        amount: transaction.amount,
        amountPaid: transaction.amountPaid || 0,
        project: transaction.project.toString(),
        arrActual: actuals.map((actual: any) => actual._id.toString()),
        exDate: transaction.exDate,
        assignedTo: transaction.assignedTo ? transaction.assignedTo.toString() : null,
        position: transaction.position ?? 0,
        updatedBy: transaction.updatedBy.toString(),
        createdAt: transaction.createdAt,
        updatedAt: transaction.updatedAt || transaction.createdAt,
        done: transaction.done ?? false,
    };
}

export async function getTransactionById(id: string): Promise<TransactionResponse | null> {
    const transaction = await Transaction.findById(id).populate('arrActual');
    if (!transaction) {
        return null;
    }
    return transactionToResponse(transaction);
}

export async function getAllTransactions(query?: GetTransactionsQuery): Promise<TransactionResponse[]> {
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

        if (filter.tags && filter.tags.length > 0) {
            mongoQuery.tags = { $in: filter.tags };
        }

        if (filter.search) {
            const searchRegex = new RegExp(filter.search, 'i');
            mongoQuery.$or = [
                { name: searchRegex },
            ];
        }
    }

    const sortField = sort?.field ?? 'position';
    const sortOrder = sort?.order === 'asc' ? 1 : -1;

    const transactionsQuery = Transaction.find(mongoQuery)
        .populate('arrActual')
        .sort({ [sortField]: sortOrder, createdAt: 1 });

    if (offset !== undefined && offset > 0) {
        transactionsQuery.skip(offset);
    }

    if (limit !== undefined && limit > 0) {
        transactionsQuery.limit(limit);
    }

    const transactions = await transactionsQuery;
    return transactions.map(transactionToResponse);
}

export async function createTransaction(body: CreateTransactionRequest): Promise<TransactionResponse> {
    // Calculate amount as sum of all connected actual amounts
    const amount = body.arrActual && body.arrActual.length > 0 
        ? await calculateAmountFromActuals(body.arrActual.map((id: any) => new mongoose.Types.ObjectId(id)))
        : 0;

    const transaction = new Transaction({
        name: body.name.trim(),
        tags: body.tags ?? [],
        active: body.active ?? true,
        type: body.type,
        amount: amount,
        amountPaid: body.amountPaid ?? 0,
        project: new mongoose.Types.ObjectId(body.project),
        arrActual: (body.arrActual ?? []).map((id: any) => new mongoose.Types.ObjectId(id)),
        exDate: body.exDate,
        assignedTo: body.assignedTo ? new mongoose.Types.ObjectId(body.assignedTo) : null,
        position: body.position ?? 0,
        updatedAt: new Date(),
        updatedBy: new mongoose.Types.ObjectId(body.updatedBy),
    });
    await transaction.save();

    // Set transaction field on linked actuals
    if (transaction.arrActual && transaction.arrActual.length > 0) {
        const actualIds = transaction.arrActual.map((id: any) => new mongoose.Types.ObjectId(id));
        await Actual.updateMany(
            { _id: { $in: actualIds } },
            { $set: { transaction: transaction.id } }
        );
    }

    return transactionToResponse(transaction);
}

export async function updateTransaction(id: string, body: UpdateTransactionRequest): Promise<TransactionResponse | null> {
    // Step 5: Update transaction - recalculate transaction.amount when arrActual changes
    // Get current transaction to track which actuals were previously linked
    const currentTransaction = await Transaction.findById(id);
    const prevActualIds = currentTransaction?.arrActual.map((id: any) => new mongoose.Types.ObjectId(id)) || [];

    const updateFields: any = {
        updatedAt: new Date()
    };

    if (body.name !== undefined) {
        updateFields.name = body.name.trim();
    }

    if (body.tags !== undefined) {
        updateFields.tags = body.tags;
    }

    if (body.type !== undefined) {
        updateFields.type = body.type;
    }

    if (body.amountPaid !== undefined) {
        updateFields.amountPaid = body.amountPaid;
    }

    if (body.project !== undefined) {
        updateFields.project = new mongoose.Types.ObjectId(body.project);
    }

    let newActualIds: mongoose.Types.ObjectId[] = prevActualIds;
    if (body.arrActual !== undefined) {
        newActualIds = body.arrActual.map((id: any) => new mongoose.Types.ObjectId(id));
        updateFields.arrActual = newActualIds;
    }

    // Step 5a: Recalculate transaction.amount when arrActual array changes
    if (body.arrActual !== undefined) {
        updateFields.amount = await calculateAmountFromActuals(newActualIds);
    }

    if (body.exDate !== undefined) {
        updateFields.exDate = body.exDate;
    }

    if (body.assignedTo !== undefined) {
        updateFields.assignedTo = new mongoose.Types.ObjectId(body.assignedTo);
    }

    if (body.position !== undefined) {
        updateFields.position = body.position;
    }

    if (body.updatedBy !== undefined) {
        updateFields.updatedBy = new mongoose.Types.ObjectId(body.updatedBy);
    }

    if (body.done !== undefined) {
        updateFields.done = body.done;
    }

    // Step 5b: Recalculate transaction.amount from all connected actuals (final calculation)
    updateFields.amount = await calculateAmountFromActuals(newActualIds);

    // Check if done field is being updated
    const isDoneUpdated = body.done !== undefined;
    const newDoneValue = body.done;

    const transaction = await Transaction.findByIdAndUpdate(
        id,
        { $set: updateFields },
        { new: true }
    );

    if (!transaction) {
        return null;
    }

    // Step 2: Remove transaction reference from actuals that are no longer linked
    // (happens after amount recalculation in Step 5)
    const idsToRemove = prevActualIds.filter((id: any) => !newActualIds.includes(id));
    if (idsToRemove.length > 0) {
        await Actual.updateMany(
            { _id: { $in: idsToRemove } },
            { $set: { transaction: null } }
        );
    }

    // Step 3: Add transaction reference to new actuals that are now linked
    // (happens after amount recalculation in Step 5)
    if (newActualIds.length > 0) {
        await Actual.updateMany(
            { _id: { $in: newActualIds } },
            { $set: { transaction: transaction._id } }
        );
    }

    // If done field was updated, propagate to connected actuals
    if (isDoneUpdated && transaction.arrActual && transaction.arrActual.length > 0) {
        await Actual.updateMany(
            { _id: { $in: transaction.arrActual.map((a: any) => a.toString()) } },
            { $set: { done: newDoneValue } }
        );
    }

    return transactionToResponse(transaction);
}

export async function deleteTransaction(id: string): Promise<{ success: boolean; error?: string }> {
    const transaction = await Transaction.findById(id);
    if (!transaction) {
        return { success: false, error: 'Transaction not found' };
    }

    // Step 1: Set transaction field to null and done to false on all actuals referencing this transaction
    const transactionId = transaction._id as any;
    await Actual.updateMany(
        { transaction: transactionId },
        { $set: { transaction: null, done: false } }
    );

    // Step 2: Remove transaction ID from project's arrTransaction
    await Project.findByIdAndUpdate(transaction.project, {
        $pull: { arrTransaction: transaction.id }
    });

    // Step 3: Delete the transaction
    const result = await Transaction.findByIdAndDelete(id);
    return { success: result !== null };
}