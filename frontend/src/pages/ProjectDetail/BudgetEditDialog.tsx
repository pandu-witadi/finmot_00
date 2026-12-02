import { useState, useEffect } from "react";
import { userApi } from "@/services/api";
import { formatNumber, getTypeLabel } from "@/utils/formatters";
import { formatDateTime } from "@/utils/dateFormatters";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Card, CardHeader, CardContent } from "@/components/ui/card";

interface BudgetEditDialogProps {
    isOpen: boolean;
    onOpenChange: (isOpen: boolean) => void;
    editBudgetForm: any;
    setEditBudgetForm: React.Dispatch<React.SetStateAction<any>>;
    onEditBudget: () => void;
    onDeleteBudget?: () => void;
    hasActuals: boolean;
}

export function BudgetEditDialog({
    isOpen,
    onOpenChange,
    editBudgetForm,
    setEditBudgetForm,
    onEditBudget,
    onDeleteBudget,
    hasActuals,
}: BudgetEditDialogProps) {
    const [users, setUsers] = useState<{id: string, name: string}[]>([]);
    const [isEditing, setIsEditing] = useState(false);

    useEffect(() => {
        if (isOpen) {
            loadUsers();
            setIsEditing(false);
        }
    }, [isOpen]);

    const loadUsers = async () => {
        try {
            const res = await userApi.getAll();
            if (Array.isArray(res.data)) {
                setUsers(res.data);
            }
        } catch (error: any) {
            console.debug("Failed to load users:", error);
        }
    };

    const handleSave = () => {
        setIsEditing(false);
        onEditBudget();
    };

    const handleCancel = () => {
        setIsEditing(false);
        onOpenChange(false);
    };

    const handleChange = (field: string, value: any) => {
        setEditBudgetForm((prev: any) => ({ ...prev, [field]: value }));
    };

    if (!isOpen) return null;

    return (
        <div className="space-y-4">
            <Card>
                <CardHeader>
                    <h2 className="text-xl font-bold">
                        {isEditing ? "Edit Budget" : "Budget Details"}
                    </h2>
                </CardHeader>
                
                <CardContent className="space-y-6">
                    {!isEditing ? (
                        <div className="space-y-4">
                            <div className="flex items-center gap-2">
                                <div className="flex items-center gap-2">
                                    {editBudgetForm.done ? (
                                        <span className="text-xs px-2 py-0.5 rounded bg-green-100 text-green-700 font-medium">Done: true</span>
                                    ) : (
                                        <span className="text-xs px-2 py-0.5 rounded bg-red-100 text-red-700 font-medium">Done: false</span>
                                    )}
                                </div>
                            </div>
                            
                            <div className="space-y-1">
                                <Label className="text-sm font-medium text-muted-foreground">Name</Label>
                                <div className="text-lg font-semibold">{editBudgetForm.name}</div>
                            </div>
                            
                            <div className="flex items-center gap-2">
                                <span className={`text-xs px-2 py-1 rounded ${
                                    editBudgetForm.type === 'income'
                                        ? 'bg-green-100 text-green-700'
                                        : 'bg-red-100 text-red-700'
                                }`}>
                                    {getTypeLabel(editBudgetForm.type)}
                                </span>
                                <span className={`text-2xl font-bold ${
                                    editBudgetForm.type === 'income'
                                        ? 'text-green-600'
                                        : 'text-red-600'
                                }`}>
                                    {formatNumber(editBudgetForm.amount)}
                                </span>
                            </div>
                            
                            <div className="space-y-1">
                                <Label className="text-xs text-muted-foreground">Note</Label>
                                <div className="text-sm text-muted-foreground whitespace-pre-wrap">
                                    {editBudgetForm.note || '—'}
                                </div>
                            </div>
                            
                            <div className="space-y-1">
                                <Label className="text-xs text-muted-foreground">Tags</Label>
                                {editBudgetForm.tags && (typeof editBudgetForm.tags === 'string' ? editBudgetForm.tags.trim().length > 0 : editBudgetForm.tags.length > 0) ? (
                                    <div className="flex flex-wrap gap-1">
                                        {((typeof editBudgetForm.tags === 'string' ? editBudgetForm.tags.split(',').map((t: string) => t.trim()).filter((t: string) => t.length > 0) : editBudgetForm.tags) as string[]).map((tag: string, idx: number) => (
                                            <span key={idx} className="text-xs px-2 py-1 bg-muted rounded">
                                                {tag}
                                            </span>
                                        ))}
                                    </div>
                                ) : (
                                    <span className="text-xs text-muted-foreground">No tags</span>
                                )}
                            </div>
                            
                            {hasActuals && (
                                <div className="flex items-center gap-2 pt-2">
                                    <span className="text-xs text-muted-foreground">Actuals connected:</span>
                                    <span className="text-xs px-2 py-0.5 rounded bg-yellow-100 text-yellow-700">
                                        Cannot delete
                                    </span>
                                </div>
                            )}
                            
                            <div className="pt-4 border-t space-y-2">
                                <div className="flex items-center justify-between text-xs text-muted-foreground">
                                    <span>Updated at: {editBudgetForm.updatedAt && formatDateTime(editBudgetForm.updatedAt)}</span>
                                </div>
                                {editBudgetForm.updatedBy && (
                                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                                        {(() => {
                                            const user = users.find(u => String(u.id) === String(editBudgetForm.updatedBy));
                                            return <span>Updated by: {user ? user.name : editBudgetForm.updatedBy}</span>;
                                        })()}
                                    </div>
                                )}
                            </div>

                            <div className="pt-4 border-t flex gap-2">
                                <Button variant="outline" onClick={() => setIsEditing(true)}>
                                    Edit
                                </Button>
                            </div>
                        </div>
                    ) : (
                        <div className="space-y-4">
                            <div className="flex items-center gap-2">
                                <Label htmlFor="editDone" className="whitespace-nowrap">Done</Label>
                                <Switch
                                    id="editDone"
                                    checked={editBudgetForm.done}
                                    onCheckedChange={(checked) => handleChange('done', checked)}
                                    className="data-[state=checked]:bg-green-600 data-[state=unchecked]:bg-red-500"
                                />
                                <span className={`text-sm font-medium ${editBudgetForm.done ? 'text-green-700' : 'text-red-600'}`}>
                                    {editBudgetForm.done ? 'Yes' : 'No'}
                                </span>
                            </div>
                            
                            <div>
                                <Label>Name</Label>
                                <Input
                                    value={editBudgetForm.name}
                                    onChange={(e) => handleChange('name', e.target.value)}
                                    className="mt-1"
                                />
                            </div>
                            
                            <div>
                                <Label>Type</Label>
                                <div className="flex gap-2 mt-1">
                                    <Button
                                        type="button"
                                        onClick={() => handleChange('type', 'income')}
                                        className={`flex-1 py-2 ${
                                            editBudgetForm.type === 'income'
                                                ? 'bg-green-200 border-green-300 text-green-800 hover:bg-green-300'
                                                : 'bg-transparent border-gray-300 text-gray-600 hover:bg-gray-50'
                                        }`}
                                    >
                                        Income
                                    </Button>
                                    <Button
                                        type="button"
                                        onClick={() => handleChange('type', 'expense')}
                                        className={`flex-1 py-2 ${
                                            editBudgetForm.type === 'expense'
                                                ? 'bg-red-200 border-red-300 text-red-800 hover:bg-red-300'
                                                : 'bg-transparent border-gray-300 text-gray-600 hover:bg-gray-50'
                                        }`}
                                    >
                                        Expense
                                    </Button>
                                </div>
                            </div>
                            
                            <div>
                                <Label>Amount</Label>
                                <Input
                                    type="text"
                                    value={formatNumber(editBudgetForm.amount)}
                                    onChange={(e) => {
                                        const rawValue = e.target.value.replace(/\./g, '');
                                        handleChange('amount', parseFloat(rawValue) || 0);
                                    }}
                                    className="mt-1"
                                />
                            </div>
                            
                            <div>
                                <Label>Tags</Label>
                                <Input
                                    value={editBudgetForm.tags?.join(', ') || ''}
                                    onChange={(e) => handleChange('tags', e.target.value.split(/\s*,\s*/).map(t => t.trim()).filter(t => t !== ''))}
                                    className="mt-1"
                                    placeholder="tag1, tag2"
                                />
                            </div>
                            
                            <div>
                                <Label>Note</Label>
                                <textarea
                                    value={editBudgetForm.note}
                                    onChange={(e) => handleChange('note', e.target.value)}
                                    className="flex h-20 w-full rounded-md border border-input bg-background px-3 py-2 resize-none"
                                    placeholder="Enter note"
                                />
                            </div>

                            <div className="pt-4 border-t flex gap-2">
                                <Button variant="outline" onClick={handleCancel}>
                                    Cancel
                                </Button>
                                {!hasActuals && onDeleteBudget && (
                                    <Button variant="destructive" onClick={onDeleteBudget}>
                                        Delete
                                    </Button>
                                )}
                                <Button onClick={handleSave}>
                                    Save
                                </Button>
                            </div>
                        </div>
                    )}
                </CardContent>
            </Card>
        </div>
    );
}