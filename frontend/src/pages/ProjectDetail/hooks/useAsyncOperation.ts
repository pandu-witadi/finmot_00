import { useState, useCallback } from 'react';
import { toast } from 'react-hot-toast';

export interface AsyncOperationState {
    isLoading: boolean;
    error: string | null;
}

export function useAsyncOperation<T>() {
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const reset = useCallback(() => {
        setIsLoading(false);
        setError(null);
    }, []);

    const operation = useCallback(
        async (
            fn: () => Promise<T>,
            successMessage: string,
            errorMessage: string
        ): Promise<T | null> => {
            setIsLoading(true);
            setError(null);

            try {
                const result = await fn();
                toast.success(successMessage);
                return result;
            } catch (error: any) {
                const errMessage =
                    error?.response?.data?.error || error?.message || errorMessage;
                setError(errMessage);
                toast.error(errMessage);
                return null;
            } finally {
                setIsLoading(false);
            }
        },
        []
    );

    const operationWithConfirm = useCallback(
        async (
            fn: () => Promise<T>,
            confirmMessage: string,
            successMessage: string,
            errorMessage: string
        ): Promise<T | null> => {
            if (!window.confirm(confirmMessage)) {
                return null;
            }
            return operation(fn, successMessage, errorMessage);
        },
        [operation]
    );

    return {
        isLoading,
        error,
        reset,
        operation,
        operationWithConfirm,
    };
}