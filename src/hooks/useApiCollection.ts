import { useCallback, useEffect, useRef, useState } from 'react';
import { request, requestWithoutAuth } from '../api/client.ts';

export async function listRecords<T>(path: string, signal?: AbortSignal, withoutAuth = false): Promise<T[]> {
  const records: T[] = [];
  const apiRequest = withoutAuth ? requestWithoutAuth : request;
  let next: string | null = `${path}${path.includes('?') ? '&' : '?'}page=1`;
  while (next) {
    const data: T[] | { count: number; next: string | null; previous: string | null; results: T[] } =
      await apiRequest<
      T[] | { count: number; next: string | null; previous: string | null; results: T[] }
      >(next, { signal });
    if (Array.isArray(data)) return data;
    records.push(...data.results);
    if (!data.next) break;
    const nextUrl: URL = new URL(data.next, window.location.origin);
    next = `${nextUrl.pathname}${nextUrl.search}`;
  }
  return records;
}

export function useApiCollection<T extends { id: string | number }>(path: string, enabled = true, withoutAuth = false) {
  const [records, setRecords] = useState<T[]>([]);
  const [loadedKey, setLoadedKey] = useState('');
  const pending = useRef(false);
  const instance = useRef(Symbol('collection'));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const key = `${path}:${revision}`;
  const loading = enabled && loadedKey !== key;
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    listRecords<T>(path, controller.signal, withoutAuth)
      .then((data) => {
        if (!controller.signal.aborted) {
          setRecords(data);
          setError('');
        }
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted)
          setError(reason instanceof Error ? reason.message : 'Unable to load records.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadedKey(key);
      });
    return () => controller.abort();
  }, [path, revision, key, enabled, withoutAuth]);
  const reload = useCallback(() => setRevision((value) => value + 1), []);
  useEffect(() => {
    const changed = (event: Event) => {
      const detail = (event as CustomEvent<{ path: string; source: symbol }>).detail;
      if (detail?.path === path && detail.source !== instance.current) reload();
    };
    window.addEventListener('greenhill:records-changed', changed);
    return () => window.removeEventListener('greenhill:records-changed', changed);
  }, [path, reload]);
  function changed() {
    window.dispatchEvent(
      new CustomEvent('greenhill:records-changed', { detail: { path, source: instance.current } }),
    );
  }
  async function save(
    record: Partial<T> & { id?: string | number },
    payload: unknown = record,
  ): Promise<T | null> {
    if (pending.current) return null;
    pending.current = true;
    setBusy(true);
    setError('');
    try {
      const exists = records.some((item) => item.id === record.id);
      const apiRequest = withoutAuth ? requestWithoutAuth : request;
      const saved = await apiRequest<T>(
        exists ? `${path}${encodeURIComponent(String(record.id))}/` : path,
        {
          method: exists ? 'PATCH' : 'POST',
          body: JSON.stringify(payload),
        },
      );
      setRecords((current) =>
        exists
          ? current.map((item) => (item.id === record.id ? saved : item))
          : [...current, saved],
      );
      changed();
      return saved;
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to save records.');
      return null;
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  async function remove(id: string | number) {
    if (pending.current) return false;
    pending.current = true;
    setBusy(true);
    setError('');
    try {
      const apiRequest = withoutAuth ? requestWithoutAuth : request;
      await apiRequest<void>(`${path}${encodeURIComponent(String(id))}/`, { method: 'DELETE' });
      setRecords((current) => current.filter((item) => item.id !== id));
      changed();
      return true;
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to delete record.');
      return false;
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  async function run<R>(operation: () => Promise<R>): Promise<R | null> {
    if (pending.current) return null;
    pending.current = true;
    setBusy(true);
    setError('');
    try {
      return await operation();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'The request failed.');
      return null;
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  return {
    records: enabled ? records : [],
    setRecords,
    loading,
    busy,
    error: enabled ? error : '',
    setError,
    save,
    remove,
    reload,
    run,
  };
}
