import { useState, useCallback, useRef } from 'react';

export type TaskStatus = 'IDLE' | 'RUNNING' | 'WAITING' | 'COMPLETED' | 'FAILED' | 'PROCESSING';

export interface PollingResponse<T> {
  data: T | null;
  status: TaskStatus;
  error: string | null;
  progress?: string;
}

export const useTaskPolling = <T,>() => {
  const [result, setResult] = useState<PollingResponse<T>>({
    data: null,
    status: 'IDLE',
    error: null,
  });
  
  const intervalRef = useRef<NodeJS.Timeout | null>(null);

  const stopPolling = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, []);

  const poll = useCallback(async (endpoint: string, taskId: string, isSearch: boolean = false) => {
    try {
      const response = await fetch(`${endpoint}/${taskId}`);
      const data = await response.json();

      const status = isSearch ? data.status : data.state;
      
      if (status === 'COMPLETED') {
        setResult({
          data: isSearch ? data : data.data,
          status: 'COMPLETED',
          error: null,
          progress: data.progress
        });
        stopPolling();
      } else if (status === 'FAILED' || status === 'ERROR') {
        setResult({
          data: null,
          status: 'FAILED',
          error: data.error || data.message || 'Task failed',
        });
        stopPolling();
      } else {
        // Only update if progress or status changed to avoid unnecessary re-renders
        setResult(prev => {
            const nextStatus = isSearch ? 'PROCESSING' : 'RUNNING';
            if (prev.status === nextStatus && prev.progress === data.progress) return prev;
            return {
                ...prev,
                status: nextStatus,
                progress: data.progress
            };
        });
      }
    } catch (err: any) {
      setResult({
        data: null,
        status: 'FAILED',
        error: err.message,
      });
      stopPolling();
    }
  }, [stopPolling]);

  const startPolling = useCallback(async (
    initiateFn: () => Promise<{ id?: string, searchId?: string }>,
    endpoint: string,
    isSearch: boolean = false
  ) => {
    stopPolling();
    setResult({ data: null, status: 'RUNNING', error: null });

    try {
      const initData = await initiateFn();
      const id = initData.id || initData.searchId;

      if (!id) throw new Error('Failed to get Task ID');

      intervalRef.current = setInterval(() => {
        poll(endpoint, id, isSearch);
      }, 2000);
    } catch (err: any) {
      setResult({ data: null, status: 'FAILED', error: err.message });
    }
  }, [poll, stopPolling]);

  // Clean up on unmount
  useEffect(() => {
    return () => stopPolling();
  }, [stopPolling]);

  return { ...result, startPolling, stopPolling };
};
