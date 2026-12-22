import { useCallback, useEffect, useRef, useState } from 'react';
import { apiRequest, errorMessage } from './api';
export function useResource<T>(path: string, enabled = true) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState('');
  const generation = useRef(0);
  const reload = useCallback(async () => {
    const current = ++generation.current;
    try {
      const result = await apiRequest<T>(path);
      if (current === generation.current) {
        setData(result);
        setError('');
      }
    } catch (error) {
      if (current === generation.current) setError(errorMessage(error));
    }
  }, [path]);
  useEffect(() => {
    if (enabled) void reload();
  }, [enabled, reload]);
  return { data, error, reload, setError };
}
export function useAction(reload: () => Promise<void>) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const clear = useCallback(() => {
    setError('');
    setMessage('');
  }, []);
  const run = async (
    action: () => Promise<unknown>,
    success = 'Đã lưu thành công.',
  ) => {
    if (busy) return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await action();
      setMessage(success);
      await reload();
    } catch (error) {
      setError(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };
  return { busy, message, error, run, clear };
}
