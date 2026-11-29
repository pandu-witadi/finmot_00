import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { formatNumber } from "@/utils/formatters";

interface DialogFormProps<T> {
    isOpen: boolean;
    onOpenChange: (isOpen: boolean) => void;
    title: string;
    description?: string;
    form: T;
    setForm: React.Dispatch<React.SetStateAction<T>>;
    onSubmit: (data: T) => void;
    renderFields: (form: T, setForm: React.Dispatch<React.SetStateAction<T>>) => React.ReactNode;
    confirmText?: string;
    cancelText?: string;
}

export function DialogForm<T>({
    isOpen,
    onOpenChange,
    title,
    description,
    form,
    setForm,
    onSubmit,
    renderFields,
    confirmText = "Confirm",
    cancelText = "Cancel",
}: DialogFormProps<T>) {
    const handleSubmit = () => {
        onSubmit(form);
        onOpenChange(false);
    };

    const handleCancel = () => {
        onOpenChange(false);
    };

    if (!isOpen) return null;

    return (
        <Dialog open={isOpen} onOpenChange={onOpenChange}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>{title}</DialogTitle>
                    {description && <DialogDescription>{description}</DialogDescription>}
                </DialogHeader>
                <div className="py-4 space-y-4">{renderFields(form, setForm)}</div>
                <DialogFooter>
                    <Button variant="outline" onClick={handleCancel}>
                        {cancelText}
                    </Button>
                    <Button onClick={handleSubmit}>{confirmText}</Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

export function DialogFormWithNumber<T extends { amount?: number }>({
    isOpen,
    onOpenChange,
    title,
    description,
    form,
    setForm,
    onSubmit,
    renderFields,
    confirmText = "Confirm",
    cancelText = "Cancel",
}: DialogFormProps<T>) {
    const handleNumberChange = (
        e: React.ChangeEvent<HTMLInputElement>,
        field: keyof T & { amount?: number }
    ) => {
        const rawValue = e.target.value.replace(/\./g, '');
        const newValue = parseFloat(rawValue) || 0;
        setForm((prev) => ({ ...prev, [field]: newValue } as T));
    };

    const renderFieldsWithNumber = (f: T, sf: React.Dispatch<React.SetStateAction<T>>) => {
        return (
            <>
                {renderFields(f, sf)}
                {('amount' in f) && (
                    <div className="grid gap-2">
                        <Label htmlFor="amount">Amount</Label>
                        <Input
                            id="amount"
                            type="text"
                            value={formatNumber((f as any).amount)}
                            onChange={(e) => handleNumberChange(e, 'amount')}
                            placeholder="0"
                        />
                    </div>
                )}
            </>
        );
    };

    return (
        <DialogForm
            isOpen={isOpen}
            onOpenChange={onOpenChange}
            title={title}
            description={description}
            form={form}
            setForm={setForm}
            onSubmit={onSubmit}
            renderFields={renderFieldsWithNumber}
            confirmText={confirmText}
            cancelText={cancelText}
        />
    );
}