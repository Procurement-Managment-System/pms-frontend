import { useEffect, useState } from 'react';

type RequestResult<T> = { data: T | undefined; loading: boolean; error: string };

/** Keep the previous response while a new request is in flight and ignore cancelled responses. */
export function useRequestResult<T>(
  load: (signal: AbortSignal, revision: number | string) => Promise<T>,
  failureMessage: string,
  enabled = true,
  revision: number | string = 0,
  keepPreviousData = true,
): RequestResult<T> {
  const [result, setResult] = useState<{
    load: typeof load;
    revision: number | string;
    data: T | undefined;
    error: string;
  }>();
  const loading = enabled && (result?.load !== load || result.revision !== revision);

  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    void load(controller.signal, revision)
      .then((data) => {
        if (!controller.signal.aborted) setResult({ load, revision, data, error: '' });
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) {
          setResult((previous) => ({
            load,
            revision,
            data: keepPreviousData ? previous?.data : undefined,
            error: reason instanceof Error ? reason.message : failureMessage,
          }));
        }
      });
    return () => controller.abort();
  }, [load, failureMessage, enabled, revision, keepPreviousData]);

  return {
    data: enabled && (keepPreviousData || !loading) ? result?.data : undefined,
    loading,
    error: !enabled || loading ? '' : result?.error ?? '',
  };
}
