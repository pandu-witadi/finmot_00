// Core dependencies:
// - React hooks for state management
// - router navigation for routing
// - API services for data fetching
// - UI components for layout
// - drag-and-drop utilities for reordering

import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { headerApi, budgetApi, actualApi, userApi, api, transactionApi } from "@/services/api";
import { useAuthStore } from "@/context/authStore";
import { toast } from "react-hot-toast";
import { DndContext, DragEndEvent } from "@dnd-kit/core";
import { SortableContext, arrayMove, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardContent } from "@/components/ui/card";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableRow, TableHead, TableHeader } from "@/components/ui/table";

import { Actual } from "./types";
import { ActualEditDialog } from "./ActualEditDialog";
import { EditActualForm } from "./types";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { formatNumber, parseTags } from "@/utils/formatters";
import { formatDate } from "@/utils/dateFormatters";
import { filterActualsBySearch, filterActualsByType, sortActualsByDate, calculateTotalAmount } from "./actuals-filters";
import { filterUsers } from "./actuals-users";
import { TypeBadge } from "./components/TypeBadge";
import { DoneBadge } from "./components/DoneBadge";

// Props interface for TabActuals component
// projectId: The ID of the project whose actuals are being managed
// active: Whether the tab is currently active
// projectName: The name of the project
interface TabActualsProps {
    projectId: string;
    active: boolean;
    projectName: string;
}

// TransactionInfo interface for storing transaction details in actuals
interface TransactionInfo {
    id: string;
    name: string;
    amount: number;
    projectName: string;
    project: string;
}

// ActualWithBudgetInfo interface extends Actual with budget and header information
// headerName: Name of the header associated with this actual's budget
// headerId: ID of the header associated with this actual's budget
// budgetType: Type of budget ('income' or 'expense')
// transaction: Optional transaction information if this actual is linked to a transaction
// assignedTo: User ID assigned to this actual
// assignedToName: Display name of the assigned user
// exDate: Execution date of the actual
// tags: Array of tags for this actual
export interface ActualWithBudgetInfo extends Actual {
    headerName: string;
    headerId: string;
    budgetType: 'income' | 'expense';
    transaction?: TransactionInfo;
    assignedTo: string | null;
    assignedToName: string;
    exDate: Date;
    tags: string[];
}

// User interface for storing user information
interface User {
    id: string;
    name: string;
    email: string;
}

// ActualSortableRow component - Enables drag-and-drop reordering of actual rows
// Uses DnD Kit's useSortable hook
function ActualSortableRow({ id, children, disabled }: { id: string; children: React.ReactNode; disabled?: boolean }) {
    const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id, disabled });

    const style = {
        transform: CSS.Transform.toString(transform),
        transition,
    };

    return (
        <tr ref={setNodeRef} style={style} {...attributes} {...listeners} className={disabled ? '' : 'cursor-move border-b border-border'}>
            {children}
        </tr>
    );
}

// =============================================================================\
// MAIN COMPONENT: TabActuals
export function TabActuals({ projectId, active }: TabActualsProps) {
    const navigate = useNavigate();

    // Core data state: actuals with budget information, loading state
    const [actuals, setActuals] = useState<ActualWithBudgetInfo[]>([]);
    const [isLoading, setIsLoading] = useState(true);

    // Edit actual dialog state
    const [isEditActualDialogOpen, setIsEditActualDialogOpen] = useState(false);
    const [editActualForm, setEditActualForm] = useState<EditActualForm>({
        id: '',
        name: '',
        note: '',
        amount: 0,
        exDate: new Date(),
        tags: '',
        assignedTo: '',
        updatedAt: new Date(),
        updatedBy: ''
    });

    // UI state for bulk selection and operations
    const [selectedActualIds, setSelectedActualIds] = useState<Set<string>>(new Set<string>());
    const [isAssignToMenuOpen, setIsAssignToMenuOpen] = useState(false);
    const [assignToSearchTerm, setAssignToSearchTerm] = useState("");
    const [allUsers, setAllUsers] = useState<User[]>([]);
    const [isLoadingUsers, setIsLoadingUsers] = useState(false);
    const [selectedUsers, setSelectedUsers] = useState<Set<string>>(new Set<string>());
    const [searchNameTerm, setSearchNameTerm] = useState("");
    const [searchTagTerm, setSearchTagTerm] = useState("");
    const [searchHeaderTerm, setSearchHeaderTerm] = useState("");

    // Register to Transaction modal state
    const [isRegisterToTransactionModalOpen, setIsRegisterToTransactionModalOpen] = useState(false);
    const [isUnregisterFromTransactionModalOpen, setIsUnregisterFromTransactionModalOpen] = useState(false);
    const [isCloneToTransactionModalOpen, setIsCloneToTransactionModalOpen] = useState(false);
    const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
    const [allProjects, setAllProjects] = useState<{ id: string; name: string }[]>([]);
    const [transactionsForSelectedProject, setTransactionsForSelectedProject] = useState<{ id: string; name: string }[]>([]);
    const [selectedTransactionId, setSelectedTransactionId] = useState<string | null>(null);
    const [isLoadingTransactions, setIsLoadingTransactions] = useState(false);
    const [cloneTransactionName, setCloneTransactionName] = useState("");

    // Filter and sort state
    const [filterType, setFilterType] = useState<'all' | 'income' | 'expense'>('all');
    const [sortByDate, setSortByDate] = useState<'none' | 'asc' | 'desc'>('none');
    const [isOrderDirty, setIsOrderDirty] = useState(false);

    // =============================================================================
    // DATA LOADING
    // =============================================================================

    // Load all data: headers, budgets, actuals, transactions, and projects
    // Also loads project's arrActual order for sorting actuals by user-defined order
    const loadData = async () => {
        try {
            // Fetch all data in parallel for better performance
            const [headersRes, budgetsRes, actualsRes, transactionsRes, projectsRes] = await Promise.all([
                headerApi.getAllByProject(projectId),
                budgetApi.getAllByProject(projectId),
                actualApi.getAllByProject(projectId),
                api.get('/transaction'),
                api.get('/project')
            ]);

            // Load project data for arrActual order
            let projectDataRes: { arrActual: string[] } | null = null;
            try {
                const projectRes = await api.get(`/project/${projectId}`);
                projectDataRes = {
                    arrActual: projectRes.data.arrActual || []
                };
            } catch (err: any) {
                console.debug("Failed to load project data:", err);
            }

            // Load all projects for the modal
            const projectsData = Array.isArray(projectsRes.data) ? projectsRes.data : [];
            const projectsList = projectsData.map((p: any) => ({ id: p._id || p.id, name: p.name }));
            setAllProjects(projectsList);

            const headersData = Array.isArray(headersRes.data) ? headersRes.data : [];
            const budgetsData = Array.isArray(budgetsRes.data) ? budgetsRes.data : [];
            const actualsData = Array.isArray(actualsRes.data) ? actualsRes.data : [];
            const transactionsData = Array.isArray(transactionsRes.data) ? transactionsRes.data : [];

            // Load users separately - don't fail if this fails (optional data)
            const allUsers: User[] = [];
            try {
                const usersRes = await userApi.getAll();
                if (Array.isArray(usersRes.data)) {
                    allUsers.push(...usersRes.data);
                }
            } catch (userError: any) {
                // Silent fail - users loading is optional
                console.debug("Failed to load users:", userError);
            }

            // Create projects map for quick lookup
            const projectsMap = new Map(projectsList.map((p: any) => [String(p.id), p.name]));

            // Map actuals with their associated budget, header, and transaction info
            const actualsWithInfo: ActualWithBudgetInfo[] = actualsData.map((actual: any) => {
                const budget = budgetsData.find(b => b.id === actual.budget);
                const header = headersData.find(h => h.id === budget?.header);

                // Find associated transaction if exists
                const transaction = actual.transaction !== null
                    ? transactionsData.find(t => t.id === actual.transaction)
                    : undefined;

                const transactionInfo = transaction ? {
                    id: transaction.id,
                    name: transaction.name,
                    amount: transaction.amount,
                    projectName: projectsMap.get(String(transaction.project)) || '',
                    project: String(transaction.project)
                } : undefined;

                return {
                    ...actual,
                    headerName: header?.name || '',
                    headerId: header?.id || '',
                    budgetType: budget?.type || 'expense',
                    transaction: transactionInfo,
                    assignedTo: actual.assignedTo ?? null,
                    assignedToName: actual.assignedTo !== null ? allUsers.find(u => String(u.id) === String(actual.assignedTo))?.name || "Unknown" : "—"
                };
            });

            // Sort actuals: first by header position, then by budget order, then by createdAt
            const sortedActuals = actualsWithInfo.sort((a, b) => {
                const headerIndexA = headersData.findIndex(h => h.id === a.headerId);
                const headerIndexB = headersData.findIndex(h => h.id === b.headerId);
                if (headerIndexA !== headerIndexB) {
                    return headerIndexA - headerIndexB;
                }

                const budgetOrderA = headersData.find(h => h.id === a.headerId)?.arrBudget?.indexOf(a.budget) ?? 0;
                const budgetOrderB = headersData.find(h => h.id === b.headerId)?.arrBudget?.indexOf(b.budget) ?? 0;
                if (budgetOrderA !== budgetOrderB) {
                    return budgetOrderA - budgetOrderB;
                }

                return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
            });

            // Use project's arrActual order if available (user-defined custom order)
            if (projectDataRes?.arrActual && projectDataRes.arrActual.length > 0) {
                const actualsWithIndex = sortedActuals.map(a => ({
                    actual: a,
                    index: projectDataRes.arrActual.indexOf(a.id)
                }));
                actualsWithIndex.sort((a, b) => {
                    const indexA = a.index !== -1 ? a.index : Infinity;
                    const indexB = b.index !== -1 ? b.index : Infinity;
                    return indexA - indexB;
                });
                setActuals(actualsWithIndex.map(x => x.actual));
            } else {
                setActuals(sortedActuals);
            }
        } catch (error: any) {
            const errorMessage = error?.response?.data?.error || error?.message || "Failed to load actuals";
            toast.error(errorMessage);
            console.error("Error loading actuals:", error);
        } finally {
            setIsLoading(false);
        }
    };

    // =============================================================================
    // FILTERING AND SORTING
    // =============================================================================

    // Apply filters: search, type, and date sorting
    // Filters are applied after data is loaded for real-time filtering
    const filteredActuals = sortActualsByDate(
        filterActualsByType(
            filterActualsBySearch(actuals, searchNameTerm, searchTagTerm, searchHeaderTerm, assignToSearchTerm),
            filterType
        ),
        sortByDate
    );

    // Calculate total amount of selected actuals
    const selectedTotalAmount = calculateTotalAmount(actuals, selectedActualIds);

    // =============================================================================
    // BULK SELECTION HELPERS
    // =============================================================================

    // Toggle single actual selection
    const toggleSelectActual = (actualId: string) => {
        const newSet = new Set(selectedActualIds);
        newSet.has(actualId) ? newSet.delete(actualId) : newSet.add(actualId);
        setSelectedActualIds(newSet);
    };

    // Toggle select all filtered actuals
    const toggleSelectAll = () => {
        if (selectedActualIds.size === filteredActuals.length) {
            setSelectedActualIds(new Set<string>());
        } else {
            setSelectedActualIds(new Set(filteredActuals.map(a => a.id)));
        }
    };

    // Load data when tab becomes active or projectId changes
    useEffect(() => {
        if (active) {
            loadData();
        }
    }, [projectId, active]);

    // =============================================================================
    // USER MANAGEMENT
    // =============================================================================

    // Load users (lazy load - only when needed)
    const loadUsers = async () => {
        if (allUsers.length > 0) return;
        setIsLoadingUsers(true);
        try {
            const res = await userApi.getAll();
            const users = Array.isArray(res.data) ? res.data : [];
            setAllUsers(users);
        } catch (error: any) {
            toast.error("Failed to load users");
        } finally {
            setIsLoadingUsers(false);
        }
    };

    // =============================================================================
    // SINGLE ACTUAL OPERATIONS
    // =============================================================================

    // Delete a single actual (validates no transaction is connected)
    const handleDeleteActual = async (actualId: string) => {
        const actual = actuals.find(a => a.id === actualId);
        if (actual && actual.transaction !== undefined) {
            toast.error("Cannot delete actual: a transaction is connected to it. Remove the transaction connection first.");
            return;
        }

        if (!window.confirm("Delete this actual item?")) {
            return;
        }

        try {
            await actualApi.delete(actualId);
            toast.success("Actual deleted successfully");
            await loadData();
        } catch (error: any) {
            const errorMessage = error?.response?.data?.error || "Failed to delete actual";
            toast.error(errorMessage);
        }
    };

    // Navigate to actual detail page
    const handleNameClick = (actual: any) => {
        // Navigate to actual detail page
        navigate(`/actuals/${actual.id}`);
    };

    // =============================================================================
    // BULK ACTUAL OPERATIONS
    // =============================================================================

    // Delete selected actuals (validates no transactions are connected)
    const handleDeleteSelected = async () => {
        if (selectedActualIds.size === 0) {
            toast.error("No actuals selected");
            return;
        }

        // Check if any selected actuals have transactions connected
        const actualsToDelete = Array.from(selectedActualIds).map(id =>
            actuals.find(a => a.id === id)
        ).filter(Boolean) as ActualWithBudgetInfo[];

        const actualsWithTransaction = actualsToDelete.filter(a =>
            a.transaction !== undefined
        );

        if (actualsWithTransaction.length > 0) {
            toast.error(`Cannot delete ${actualsWithTransaction.length} actual(s) because they have transactions connected. Remove the transaction connection first.`);
            return;
        }

        if (!window.confirm(`Delete ${selectedActualIds.size} selected actual item(s)?`)) {
            return;
        }

        try {
            await Promise.all(Array.from(selectedActualIds).map(id => actualApi.delete(id)));
            toast.success(`${selectedActualIds.size} actual(s) deleted successfully`);
            setSelectedActualIds(new Set<string>());
            await loadData();
        } catch (error: any) {
            const errorMessage = error?.response?.data?.error || "Failed to delete actuals";
            toast.error(errorMessage);
        }
    };

    // =============================================================================
    // TRANSACTION REGISTRATION
    // =============================================================================

    // Load transactions for a specific project
    const loadTransactionsForProject = async (projectId: string) => {
        setIsLoadingTransactions(true);
        try {
            // Get all transactions for the project
            const transactionsRes = await transactionApi.getAll({ project: projectId });
            const allTransactions = Array.isArray(transactionsRes.data) ? transactionsRes.data : [];

            const transactionsList = allTransactions.map((t: any) => ({ id: t._id || t.id, name: t.name }));

            setTransactionsForSelectedProject(transactionsList);
        } catch (error: any) {
            toast.error("Failed to load transactions");
        } finally {
            setIsLoadingTransactions(false);
        }
    };

    // Handle project selection in register modal
    const handleProjectSelect = (projectId: string) => {
        setSelectedProjectId(projectId);
        setTransactionsForSelectedProject([]);
        setSelectedTransactionId(null);
        loadTransactionsForProject(projectId);
    };

    // Register multiple selected actuals to the same transaction
    const handleRegisterSelectedToTransaction = async () => {
        if (selectedActualIds.size === 0) {
            toast.error("No actuals selected");
            return;
        }

        if (!selectedTransactionId) {
            toast.error("Please select a transaction");
            return;
        }

        if (selectedActualIds.size > 1 && !window.confirm(`Register ${selectedActualIds.size} selected actual(s) to the same transaction?`)) {
            return;
        }

        try {
            await Promise.all(Array.from(selectedActualIds).map(actualId =>
                actualApi.update(actualId, { transaction: selectedTransactionId })
            ));
            toast.success(`${selectedActualIds.size} actual(s) registered to transaction successfully`);
            setSelectedActualIds(new Set<string>());
            setIsRegisterToTransactionModalOpen(false);
            setSelectedProjectId(null);
            setTransactionsForSelectedProject([]);
            setSelectedTransactionId(null);
            await loadData();
        } catch (error: any) {
            const errorMessage = error?.response?.data?.error || "Failed to register actuals to transaction";
            toast.error(errorMessage);
        }
    };

    // =============================================================================
    // TRANSACTION CLONING
    // =============================================================================

    // Clone a single actual to a new transaction
    const handleCloneToTransaction = async (actualId: string) => {
        if (!cloneTransactionName.trim()) {
            toast.error("Transaction name is required");
            return;
        }

        try {
            const user = useAuthStore.getState().user;
            await actualApi.cloneToTransaction({
                actualId: actualId,
                transactionName: cloneTransactionName,
                updatedBy: user?.id,
            });

            toast.success("Actual cloned to transaction successfully");
            setIsCloneToTransactionModalOpen(false);
            setCloneTransactionName("");
            await loadData();
        } catch (error: any) {
            const errorMessage = error?.response?.data?.error || "Failed to clone actual to transaction";
            toast.error(errorMessage);
        }
    };

    // Clone multiple selected actuals to new transactions (one per actual)
    const handleCloneSelectedToTransaction = async () => {
        if (selectedActualIds.size === 0) {
            toast.error("No actuals selected");
            return;
        }

        if (!cloneTransactionName.trim()) {
            toast.error("Transaction name is required");
            return;
        }

        if (selectedActualIds.size > 1 && !window.confirm(`Clone ${selectedActualIds.size} selected actual(s) to new transaction(s)?`)) {
            return;
        }

        try {
            const user = useAuthStore.getState().user;
            await Promise.all(Array.from(selectedActualIds).map(actualId =>
                actualApi.cloneToTransaction({
                    actualId: actualId,
                    transactionName: cloneTransactionName,
                    updatedBy: user?.id,
                })
            ));
            toast.success(`${selectedActualIds.size} actual(s) cloned to transaction(s) successfully`);
            setSelectedActualIds(new Set<string>());
            setIsCloneToTransactionModalOpen(false);
            setCloneTransactionName("");
            await loadData();
        } catch (error: any) {
            const errorMessage = error?.response?.data?.error || "Failed to clone actuals to transaction";
            toast.error(errorMessage);
        }
    };

    // =============================================================================
    // TRANSACTION UNREGISTRATION
    // =============================================================================

    // Unregister selected actuals from their transactions
    const handleUnregisterFromTransaction = () => {
        if (selectedActualIds.size === 0) {
            toast.error("No actuals selected");
            return;
        }

        const selectedActuals = Array.from(selectedActualIds).map(id =>
            actuals.find(a => a.id === id)
        ).filter(Boolean) as ActualWithBudgetInfo[];

        const actualsWithTransaction = selectedActuals.filter(a => a.transaction !== undefined);

        if (actualsWithTransaction.length === 0) {
            toast.error("Selected actuals are not linked to any transaction");
            return;
        }

        setIsUnregisterFromTransactionModalOpen(true);
    };

    const handleConfirmUnregisterFromTransaction = async () => {
        const selectedActuals = Array.from(selectedActualIds).map(id =>
            actuals.find(a => a.id === id)
        ).filter(Boolean) as ActualWithBudgetInfo[];

        const actualsWithTransaction = selectedActuals.filter(a => a.transaction !== undefined);

        if (actualsWithTransaction.length === 0) {
            toast.error("Selected actuals are not linked to any transaction");
            return;
        }

        try {
            await Promise.all(actualsWithTransaction.map(actual =>
                actualApi.update(actual.id, { transaction: null })
            ));
            toast.success(`${actualsWithTransaction.length} actual(s) unregistered from transaction(s) successfully`);
            setSelectedActualIds(new Set<string>());
            setIsUnregisterFromTransactionModalOpen(false);
            await loadData();
        } catch (error: any) {
            const errorMessage = error?.response?.data?.error || "Failed to unregister actuals from transaction";
            toast.error(errorMessage);
        }
    };

    // =============================================================================
    // ACTUAL UPDATE OPERATIONS
    // =============================================================================

    // Assign selected actuals to a user
    const handleAssignTo = async () => {
        if (selectedActualIds.size === 0) return;

        const user_ids = Array.from(selectedUsers);
        if (user_ids.length === 0) {
            toast.error("Please select at least one user");
            return;
        }

        if (!window.confirm(`Assign ${selectedActualIds.size} selected actual(s) to ${user_ids.length} user(s)?`)) {
            return;
        }

        try {
            await Promise.all(Array.from(selectedActualIds).map(actualId =>
                actualApi.update(actualId, { assignedTo: Array.from(selectedUsers)[0] })
            ));
            toast.success(`${selectedActualIds.size} actual(s) assigned successfully`);
            setSelectedActualIds(new Set<string>());
            setSelectedUsers(new Set<string>());
            setIsAssignToMenuOpen(false);
            await loadData();
        } catch (error: any) {
            const errorMessage = error?.response?.data?.error || "Failed to assign actuals";
            toast.error(errorMessage);
        }
    };

    // Update a single actual record
    const handleEditActual = async () => {
        try {
            const tagArray = parseTags(editActualForm.tags);
            await actualApi.update(editActualForm.id, {
                name: editActualForm.name.trim(),
                note: editActualForm.note,
                amount: editActualForm.amount,
                exDate: editActualForm.exDate,
                tags: tagArray,
                assignedTo: editActualForm.assignedTo
            });
            toast.success("Actual updated successfully");
            setIsEditActualDialogOpen(false);
            setEditActualForm({ id: '', name: '', note: '', amount: 0, exDate: new Date(), tags: '', assignedTo: '', updatedAt: new Date(), updatedBy: '' });
            await loadData();
        } catch (error: any) {
            const errorMessage = error?.response?.data?.error || "Failed to update actual";
            toast.error(errorMessage);
        }
    };

    // =============================================================================
    // DRAG AND DROP
    // =============================================================================

    // Only update displayOrder when user clicks save, not on drag
    const handleActualDragEnd = (event: DragEndEvent) => {
        const { active, over } = event;

        if (!over || active.id === over.id) {
            return;
        }

        const activeIndex = actuals.findIndex((a) => a.id === active.id);
        const overIndex = actuals.findIndex((a) => a.id === over.id);

        if (activeIndex === -1 || overIndex === -1) {
            return;
        }

        const newActuals = arrayMove(actuals, activeIndex, overIndex);
        setActuals(newActuals);
        setIsOrderDirty(true);
    };

    // Save the current order of actuals to the project
    const handleSavePosition = async () => {
        try {
            const orderToSave = isOrderDirty ? actuals.map(a => a.id) : filteredActuals.map(a => a.id);
            await api.put(`/project/${projectId}`, { arrActual: orderToSave });
            setIsOrderDirty(false);
            toast.success("Actual position saved successfully");
        } catch (error: any) {
            console.error("Failed to save position:", error);
            toast.error("Failed to save position");
        }
    };

    // =============================================================================
    // UI RENDERERS
    // =============================================================================

    // Render the loading spinner while data is being fetched
    if (isLoading) {
        return (
            <div className="flex items-center justify-center min-h-screen">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
            </div>
        );
    }

    // Filter users based on search term
    const filteredUsers = filterUsers(allUsers, assignToSearchTerm);

    // =============================================================================
    // MAIN RENDER
    // =============================================================================

    // Render the main tab content with actual table and dialogs
    return (
        <div className="space-y-6">
            <Card>
                <CardHeader>
                    <div className="flex items-center justify-between">
                        {selectedActualIds.size > 0 && (
                            <DropdownMenu>
                                <DropdownMenuTrigger render={<span className="inline-flex items-center justify-center rounded-lg border border-input bg-background px-3 py-1.5 text-sm font-medium hover:bg-accent hover:text-accent-foreground h-8" onClick={(e) => {
                                    e.stopPropagation();
                                }}>
                                    {selectedActualIds.size} selected
                                </span>}>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end">
                                        {/* Assign to User menu item */}
                                        <DropdownMenuItem onClick={() => {
                                            setIsAssignToMenuOpen(true);
                                            loadUsers();
                                        }}>
                                            Assign to User
                                        </DropdownMenuItem>
                                        {/* Register to Transaction menu item */}
                                        <DropdownMenuItem onClick={() => {
                                            setIsRegisterToTransactionModalOpen(true);
                                            setSelectedProjectId(null);
                                            setTransactionsForSelectedProject([]);
                                            setSelectedTransactionId(null);
                                            if (projectId) {
                                                setSelectedProjectId(projectId);
                                                loadTransactionsForProject(projectId);
                                            }
                                        }} disabled={selectedActualIds.size === 0}>
                                            Register to Transaction
                                        </DropdownMenuItem>
                                        {/* Unregister from Transaction menu item */}
                                        <DropdownMenuItem onClick={() => {
                                            handleUnregisterFromTransaction();
                                        }} disabled={selectedActualIds.size === 0}>
                                            Unregister from Transaction
                                        </DropdownMenuItem>
                                        {/* Clone to Transaction menu item */}
                                        <DropdownMenuItem onClick={() => {
                                            setIsCloneToTransactionModalOpen(true);
                                            setCloneTransactionName("");
                                            if (selectedActualIds.size === 1) {
                                                const actual = actuals.find(a => a.id === Array.from(selectedActualIds)[0]);
                                                setCloneTransactionName(actual?.name || '');
                                            }
                                        }} disabled={selectedActualIds.size === 0}>
                                            Clone to Transaction
                                        </DropdownMenuItem>
                                        <div className="border-b border-border" />
                                        {/* Delete menu item - always last */}
                                        <DropdownMenuItem onClick={handleDeleteSelected} className="font-bold text-red-600 hover:text-red-700 hover:bg-red-50">
                                            Delete
                                        </DropdownMenuItem>
                                    </DropdownMenuContent>
                            </DropdownMenu>
                        )}
                        <div className="flex flex-wrap items-center gap-4">
                            <div className="flex items-center gap-2">
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    onClick={handleSavePosition}
                                    title="Save actual positions"
                                >
                                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-save">
                                        <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" />
                                        <path d="M17 21v-8H7v8" />
                                        <path d="M7 10V3a1 1 0 0 1 1-1h5v7" />
                                    </svg>
                                </Button>
                                <Input
                                    placeholder="Name"
                                    value={searchNameTerm}
                                    onChange={(e) => setSearchNameTerm(e.target.value)}
                                    className="h-8 w-24"
                                />
                                <Input
                                    placeholder="Tags"
                                    value={searchTagTerm}
                                    onChange={(e) => setSearchTagTerm(e.target.value)}
                                    className="h-8 w-24"
                                />
                                <Input
                                    placeholder="Header"
                                    value={searchHeaderTerm}
                                    onChange={(e) => setSearchHeaderTerm(e.target.value)}
                                    className="h-8 w-24"
                                />
                                <Input
                                    placeholder="asgTo"
                                    value={assignToSearchTerm}
                                    onChange={(e) => setAssignToSearchTerm(e.target.value)}
                                    className="h-8 w-24"
                                />
                            </div>
                            <div className="flex items-center gap-2">
                                {/* Type filter dropdown */}
                                <DropdownMenu>
                                    <DropdownMenuTrigger asChild={true}>
                                        <div className="inline-flex items-center justify-center whitespace-nowrap rounded-md text-xs font-medium ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 border border-input bg-background px-3 py-1.5 hover:bg-accent hover:text-accent-foreground h-8 px-3 cursor-pointer">
                                            Type: {filterType === 'all' ? 'All' : filterType === 'income' ? 'Income' : 'Expense'}
                                        </div>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent align="end">
                                        <DropdownMenuItem onClick={() => setFilterType('all')}>
                                            All Types
                                        </DropdownMenuItem>
                                        <DropdownMenuItem onClick={() => setFilterType('income')}>
                                            Income
                                        </DropdownMenuItem>
                                        <DropdownMenuItem onClick={() => setFilterType('expense')}>
                                            Expense
                                        </DropdownMenuItem>
                                    </DropdownMenuContent>
                                </DropdownMenu>
                                {/* Date sort dropdown */}
                                <DropdownMenu>
                                    <DropdownMenuTrigger asChild={true}>
                                        <div className="inline-flex items-center justify-center whitespace-nowrap rounded-md text-xs font-medium ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 border border-input bg-background px-3 py-1.5 hover:bg-accent hover:text-accent-foreground h-8 px-3 cursor-pointer">
                                            Sort: {sortByDate === 'none' ? 'None' : sortByDate === 'asc' ? 'Oldest' : 'Newest'}
                                        </div>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent align="end">
                                        <DropdownMenuItem onClick={() => setSortByDate('none')}>
                                            None
                                        </DropdownMenuItem>
                                        <DropdownMenuItem onClick={() => setSortByDate('asc')}>
                                            Oldest
                                        </DropdownMenuItem>
                                        <DropdownMenuItem onClick={() => setSortByDate('desc')}>
                                            Newest
                                        </DropdownMenuItem>
                                    </DropdownMenuContent>
                                </DropdownMenu>
                            </div>
                        </div>
                        <div className="text-right">
                            <div className="text-xs font-medium">
                                Total: {formatNumber(selectedTotalAmount)}
                            </div>
                        </div>
                    </div>
                </CardHeader>
                <CardContent>
                    {/* Drag and drop enabled table */}
                    <DndContext onDragEnd={handleActualDragEnd}>
                        <SortableContext items={filteredActuals.map((a) => a.id)} strategy={verticalListSortingStrategy}>
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead className="w-10 px-2 py-3 bg-cyan-50 hover:bg-muted">
                                            <input
                                                type="checkbox"
                                                className="h-4 w-4 accent-primary"
                                                checked={selectedActualIds.size > 0 && selectedActualIds.size === filteredActuals.length}
                                                onChange={toggleSelectAll}
                                            />
                                        </TableHead>
                                        <TableHead className="w-[20%] bg-cyan-50 hover:bg-muted">Name</TableHead>
                                        <TableHead className="w-[10%] bg-cyan-50 hover:bg-muted">Tags</TableHead>
                                        <TableHead className="w-[10%] bg-cyan-50 hover:bg-muted">Header</TableHead>
                                        <TableHead className="w-[6%] text-center bg-cyan-50 hover:bg-muted">stat</TableHead>
                                        <TableHead className="w-[10%] text-right bg-cyan-50 hover:bg-muted">Amount</TableHead>
                                        <TableHead className="w-[6%] text-right bg-cyan-50 hover:bg-muted">exDate</TableHead>
                                        <TableHead className="w-[7%] bg-cyan-50 hover:bg-muted">asgTo</TableHead>
                                        <TableHead className="w-[20%] border-l-2 border-border bg-cyan-50 hover:bg-muted">trxName</TableHead>
                                        <TableHead className="w-[8%] text-right bg-cyan-50 hover:bg-muted">trxAmount</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {filteredActuals.map((actual) => (
                                        <ActualSortableRow key={actual.id} id={actual.id} disabled={false}>
                                            <TableCell className="w-10 px-2 py-3 text-left hover:bg-muted">
                                                <input
                                                    type="checkbox"
                                                    className="h-4 w-4 accent-primary"
                                                    checked={selectedActualIds.has(actual.id)}
                                                    onChange={() => toggleSelectActual(actual.id)}
                                                    onPointerDown={(e) => {
                                                        e.stopPropagation();
                                                    }}
                                                />
                                            </TableCell>
                                            <TableCell className="w-[20%] font-medium py-3 hover:bg-muted">
                                                <div className="flex items-center gap-2">
                                                    <span
                                                        className="cursor-pointer hover:underline font-medium"
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            handleNameClick(actual);
                                                        }}
                                                        onPointerDown={(e) => {
                                                            e.stopPropagation();
                                                        }}
                                                    >
                                                        {actual.name}
                                                    </span>
                                                </div>
                                            </TableCell>
                                            <TableCell className="w-[10%] text-sm py-3 hover:bg-muted">
                                                {actual.tags && actual.tags.length > 0 ? (
                                                    <div className="flex flex-col gap-0.5">
                                                        {actual.tags.map((tag: string, idx: number) => (
                                                            <span key={idx} className="text-xs">
                                                                {tag}
                                                            </span>
                                                        ))}
                                                    </div>
                                                ) : (
                                                    <span className="text-muted-foreground">—</span>
                                                )}
                                            </TableCell>
                                            <TableCell className="w-[12%] text-sm text-muted-foreground py-3 hover:bg-muted">
                                                {actual.headerName}
                                            </TableCell>
                                            <TableCell className="text-center py-3 hover:bg-muted">
                                                <div className="flex items-center justify-center gap-1">
                                                    <TypeBadge type={actual.budgetType} />
                                                    <DoneBadge done={actual.done} />
                                                </div>
                                            </TableCell>
                                            <TableCell className="w-[12%] text-right py-3 hover:bg-muted">
                                                <span className="text-xs font-medium">
                                                    {formatNumber(actual.amount)}
                                                </span>
                                            </TableCell>
                                            <TableCell className="w-[6%] text-right text-sm text-muted-foreground py-3 hover:bg-muted">
                                                {actual.exDate ? <span className="text-xs">{formatDate(actual.exDate)}</span> : '—'}
                                            </TableCell>
                                            <TableCell className="w-[9%] text-sm text-muted-foreground py-3 hover:bg-muted">
                                                {actual.assignedToName !== "—" ? (
                                                    <span className="text-xs font-medium">{actual.assignedToName}</span>
                                                ) : (
                                                    <span className="text-xs text-muted-foreground">—</span>
                                                )}
                                            </TableCell>
                                            <TableCell className="w-[25%] text-sm text-muted-foreground border-l-2 border-border py-3 hover:bg-muted">
                                                {actual.transaction ? (
                                                    <div className="flex flex-col">
                                                        <span className="font-medium text-primary">{actual.transaction.name}</span>
                                                        <Link
                                                            to={`/projects/${actual.transaction.project}?tab=transactions`}
                                                            className="text-xs italic text-muted-foreground hover:underline"
                                                            onClick={(e) => e.stopPropagation()}
                                                        >
                                                            {actual.transaction.projectName}
                                                        </Link>
                                                    </div>
                                                ) : (
                                                    <span className="text-muted-foreground">—</span>
                                                )}
                                            </TableCell>
                                            <TableCell className="text-right py-3 hover:bg-muted">
                                                <span className="text-xs font-medium">
                                                    {actual.transaction ? formatNumber(actual.transaction.amount) : '-'}
                                                </span>
                                            </TableCell>
                                        </ActualSortableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </SortableContext>
                    </DndContext>

                    {/* Edit Actual Dialog */}
                    <ActualEditDialog
                        isOpen={isEditActualDialogOpen}
                        onOpenChange={setIsEditActualDialogOpen}
                        editActualForm={editActualForm}
                        setEditActualForm={setEditActualForm}
                        onEditActual={handleEditActual}
                        onDeleteActual={() => handleDeleteActual(editActualForm.id)}
                    />

                    {/* Register to Transaction Modal */}
                    <Dialog open={isRegisterToTransactionModalOpen} onOpenChange={setIsRegisterToTransactionModalOpen}>
                        <DialogContent className="max-w-4xl max-h-[80vh] flex flex-col">
                            <DialogHeader>
                                <DialogTitle>Register to Transaction</DialogTitle>
                            </DialogHeader>

                            <div className="flex-1 overflow-hidden flex flex-col">
                                <div className="flex gap-4 h-full">
                                    {/* Projects Column */}
                                    <div className="flex-1 border-r border-border">
                                        <div className="p-3 border-b">
                                            <h4 className="text-sm font-semibold">Projects</h4>
                                        </div>
                                        <div className="flex-1 overflow-auto p-2 space-y-1">
                                            {allProjects.map(project => (
                                                <div
                                                    key={project.id}
                                                    onClick={() => handleProjectSelect(project.id)}
                                                    className={`flex items-center gap-2 p-2 rounded cursor-pointer hover:bg-accent ${selectedProjectId === project.id ? 'bg-accent font-medium' : ''}`}
                                                >
                                                    {project.name}
                                                </div>
                                            ))}
                                        </div>
                                    </div>

                                    {/* Transactions Column */}
                                    <div className="flex-1">
                                        <div className="p-3 border-b">
                                            <h4 className="text-sm font-semibold">Transactions</h4>
                                        </div>
                                        <div className="flex-1 overflow-auto p-2 space-y-1">
                                            {isLoadingTransactions ? (
                                                <div className="flex items-center justify-center h-32">
                                                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
                                                </div>
                                            ) : transactionsForSelectedProject.length > 0 ? (
                                                transactionsForSelectedProject.map(transaction => (
                                                    <div
                                                        key={transaction.id}
                                                        onClick={() => setSelectedTransactionId(transaction.id)}
                                                        className={`flex items-center gap-2 p-2 rounded cursor-pointer hover:bg-accent ${selectedTransactionId === transaction.id ? 'bg-accent font-medium' : ''}`}
                                                    >
                                                        {transaction.name}
                                                    </div>
                                                ))
                                            ) : (
                                                <div className="flex items-center justify-center h-32 text-muted-foreground text-sm">
                                                    No transactions found
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <DialogFooter>
                                <Button
                                    variant="outline"
                                    onClick={() => {
                                        setIsRegisterToTransactionModalOpen(false);
                                        setSelectedProjectId(null);
                                        setTransactionsForSelectedProject([]);
                                        setSelectedTransactionId(null);
                                    }}
                                >
                                    Cancel
                                </Button>
                                <Button
                                    onClick={handleRegisterSelectedToTransaction}
                                    disabled={!selectedTransactionId || selectedActualIds.size === 0}
                                >
                                    Register
                                </Button>
                            </DialogFooter>
                        </DialogContent>
                    </Dialog>

                    {/* Clone to Transaction Modal */}
                    <Dialog open={isCloneToTransactionModalOpen} onOpenChange={setIsCloneToTransactionModalOpen}>
                        <DialogContent className="max-w-md">
                            <DialogHeader>
                                <DialogTitle>Clone Actual to Transaction</DialogTitle>
                            </DialogHeader>
                            <div className="py-4 space-y-4">
                                <div className="p-4 bg-muted rounded-lg">
                                    <label className="text-sm font-medium">Transaction Name</label>
                                    <Input
                                        className="w-full mt-2"
                                        placeholder="Enter transaction name"
                                        value={cloneTransactionName}
                                        onChange={(e) => setCloneTransactionName(e.target.value)}
                                        autoFocus
                                    />
                                    <p className="text-xs text-muted-foreground mt-2">
                                        {selectedActualIds.size > 1
                                            ? `This will create ${selectedActualIds.size} new transaction(s), one for each selected actual.`
                                            : "This will create a new transaction for the selected actual."}
                                    </p>
                                </div>
                            </div>
                            <DialogFooter>
                                <Button
                                    variant="outline"
                                    onClick={() => {
                                        setIsCloneToTransactionModalOpen(false);
                                        setCloneTransactionName("");
                                    }}
                                >
                                    Cancel
                                </Button>
                                <Button
                                    onClick={selectedActualIds.size === 1
                                        ? () => handleCloneToTransaction(Array.from(selectedActualIds)[0])
                                        : handleCloneSelectedToTransaction
                                    }
                                    disabled={!cloneTransactionName.trim() || selectedActualIds.size === 0}
                                >
                                    Clone
                                </Button>
                            </DialogFooter>
                        </DialogContent>
                    </Dialog>

                    {/* Unregister from Transaction Modal */}
                    <Dialog open={isUnregisterFromTransactionModalOpen} onOpenChange={setIsUnregisterFromTransactionModalOpen}>
                        <DialogContent className="max-w-md">
                            <DialogHeader>
                                <DialogTitle>Unregister from Transaction</DialogTitle>
                            </DialogHeader>
                            <div className="py-4 space-y-4">
                                <div className="p-4 bg-muted rounded-lg">
                                    <p className="text-sm text-muted-foreground">
                                        This will remove the selected actual(s) from their current transaction(s).
                                    </p>
                                    <p className="text-sm font-medium mt-2">
                                        {selectedActualIds.size} actual(s) will be unregistered.
                                    </p>
                                </div>
                            </div>
                            <DialogFooter>
                                <Button
                                    variant="outline"
                                    onClick={() => {
                                        setIsUnregisterFromTransactionModalOpen(false);
                                    }}
                                >
                                    Cancel
                                </Button>
                                <Button
                                    onClick={handleConfirmUnregisterFromTransaction}
                                    disabled={selectedActualIds.size === 0}
                                >
                                    Unregister
                                </Button>
                            </DialogFooter>
                        </DialogContent>
                    </Dialog>

                    {/* Assign to User Modal */}
                    {isAssignToMenuOpen && (
                        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
                            <div className="bg-background rounded-lg shadow-lg w-[400px] max-h-[80vh] flex flex-col">
                                <div className="p-4 border-b">
                                    <h3 className="text-lg font-semibold">Assign to User</h3>
                                    <p className="text-sm text-muted-foreground">Select users for {selectedActualIds.size} actual(s)</p>
                                </div>

                                <div className="p-3 border-b">
                                    <Input
                                        placeholder="Search users..."
                                        value={assignToSearchTerm}
                                        onChange={(e) => setAssignToSearchTerm(e.target.value)}
                                        className="h-8"
                                    />
                                </div>

                                <div className="flex-1 overflow-auto p-2 space-y-1">
                                    {isLoadingUsers ? (
                                        <div className="flex items-center justify-center h-32">
                                            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
                                        </div>
                                    ) : (
                                        filteredUsers.map(user => (
                                            <div
                                                key={user.id}
                                                onClick={() => {
                                                    const newSet = new Set(selectedUsers);
                                                    newSet.has(user.id) ? newSet.delete(user.id) : newSet.add(user.id);
                                                    setSelectedUsers(newSet);
                                                }}
                                                className={`flex items-center gap-2 p-2 rounded cursor-pointer hover:bg-accent ${selectedUsers.has(user.id) ? 'bg-accent' : ''}`}
                                            >
                                                <div className={`w-4 h-4 border rounded flex items-center justify-center ${selectedUsers.has(user.id) ? 'border-primary bg-primary text-primary-foreground' : 'border-input'}`}>
                                                    {selectedUsers.has(user.id) && (
                                                        <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                                        </svg>
                                                    )}
                                                </div>
                                                <div className="flex-1">
                                                    <div className="font-medium text-sm">{user.name}</div>
                                                    <div className="text-xs text-muted-foreground">{user.email}</div>
                                                </div>
                                            </div>
                                        ))
                                    )}
                                </div>

                                <div className="p-3 border-t flex justify-end gap-2">
                                    <Button
                                        variant="outline"
                                        onClick={() => {
                                            setIsAssignToMenuOpen(false);
                                            setAssignToSearchTerm("");
                                            setSelectedUsers(new Set<string>());
                                        }}
                                    >
                                        Cancel
                                    </Button>
                                    <Button onClick={handleAssignTo}>
                                        Assign ({selectedUsers.size} selected)
                                    </Button>
                                </div>
                            </div>
                        </div>
                    )}
                </CardContent>
            </Card>
        </div>
    );
}

// Export TabActuals component as default
export default TabActuals;