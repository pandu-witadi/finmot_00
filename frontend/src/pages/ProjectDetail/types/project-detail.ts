// Common types for Project Detail feature

export type SortOrder = 'none' | 'asc' | 'desc';
export type TypeFilter = 'all' | 'income' | 'expense';

export interface FilterState {
    searchNameTerm: string;
    searchTagTerm: string;
    searchHeaderTerm: string;
    assignToSearchTerm: string;
}

export interface SortState {
    filterType: TypeFilter;
    sortByDate: SortOrder;
}

export interface SelectionState {
    id: string;
    selectedIds: Set<string>;
}

// Form interfaces
export interface HeaderForm {
    name: string;
    type: 'income' | 'expense';
    tags: string;
}

export interface EditHeaderForm {
    id: string;
    name: string;
    type: 'income' | 'expense';
    tags: string;
}

export interface BudgetForm {
    name: string;
    note?: string;
    type: 'income' | 'expense';
    amount: number;
    tags: string;
}

export interface EditBudgetForm {
    id: string;
    name: string;
    note?: string;
    type: 'income' | 'expense';
    amount: number;
    tags: string;
    done: boolean;
    updatedAt?: Date;
    updatedBy?: string;
}

export interface EditActualForm {
    id: string;
    name: string;
    note?: string;
    amount: number;
    exDate: Date;
    tags: string;
    assignedTo: string | null;
    transaction?: string | null;
    updatedAt: Date;
    updatedBy: string;
}

export interface EditTransactionForm {
    id: string;
    name: string;
    type: 'income' | 'expense';
    amount: number;
    amountPaid: number;
    tags: string;
    active: boolean;
    exDate: Date;
    assignedTo: string | null;
    updatedAt: Date;
    updatedBy: string;
}

export interface TransactionForm {
    name: string;
    type: 'income' | 'expense';
    amount: number;
    amountPaid?: number;
    tags: string;
    active: boolean;
}

export interface BudgetWithName {
    budget: Budget;
    name: string;
}

// Response interfaces
export interface Header {
    id: string;
    name: string;
    type: 'income' | 'expense';
    tags: string[];
    project: string;
    arrBudget: string[];
    done: boolean;
    [key: string]: any;
}

export interface Budget {
    id: string;
    name: string;
    note?: string;
    type: 'income' | 'expense';
    amount: number;
    tags: string[];
    project: string;
    header: string;
    arrActual: string[];
    done: boolean;
    [key: string]: any;
}

export interface Actual {
    id: string;
    name: string;
    note?: string;
    amount: number;
    budget: string;
    active: boolean;
    project: string;
    exDate: Date;
    assignedTo: string;
    updatedAt: Date;
    updatedBy: string;
    createdAt: string;
    done: boolean;
    [key: string]: any;
}

export interface Transaction {
    id: string;
    name: string;
    type: 'income' | 'expense';
    amount: number;
    amountPaid: number;
    tags: string[];
    project: string;
    active: boolean;
    exDate: Date;
    assignedTo: string | null;
    arrActual: string[];
    position: number;
    done: boolean;
    updatedBy: string;
    createdAt: Date;
    updatedAt: Date;
}

// User interface
export interface User {
    id: string;
    name: string;
    email: string;
}

// Actual with budget info (used in TabActuals)
export interface ActualWithBudgetInfo extends Actual {
    headerName: string;
    headerId: string;
    budgetType: 'income' | 'expense';
    assignedToName: string;
    exDate: Date;
    tags: string[];
    transaction?: TransactionInfo;
}

export interface TransactionInfo {
    id: string;
    name: string;
    amount: number;
    projectName: string;
    project: string;
}