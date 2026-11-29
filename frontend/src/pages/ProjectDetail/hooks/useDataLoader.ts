import { useState, useEffect, useCallback } from 'react';
import { toast } from 'react-hot-toast';

export interface DataLoaderState {
    isLoading: boolean;
    error: string | null;
    data: any[] | null;
}

export function useDataLoader<T = any>(
    loaderFn: () => Promise<any>,
    deps: any[] = []
): {
    data: T[];
    isLoading: boolean;
    error: string | null;
    refetch: () => void;
} {
    const [state, setState] = useState<DataLoaderState>({
        isLoading: true,
        error: null,
        data: null,
    });

    const loadData = useCallback(async () => {
        setState((prev) => ({ ...prev, isLoading: true, error: null }));
        try {
            const res = await loaderFn();
            const data = Array.isArray(res.data) ? res.data : [];
            setState({ isLoading: false, error: null, data });
            return data;
        } catch (error: any) {
            const errorMessage =
                error?.response?.data?.error ||
                error?.message ||
                'Failed to load data';
            setState((prev) => ({ ...prev, isLoading: false, error: errorMessage }));
            toast.error(errorMessage);
            return [];
        }
    }, [loaderFn]);

    useEffect(() => {
        loadData();
    }, deps);

    return {
        data: state.data || [],
        isLoading: state.isLoading,
        error: state.error,
        refetch: loadData,
    };
}