import { useCallback, useEffect, useState } from "react";

// Mali hook za dohvaćanje podataka: loading, greška, podaci (lekcija 3.10)
export function useAsync<T>(fn: () => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let ignore = false;
    setIsLoading(true);
    setError(null);
    fn()
      .then((d) => { if (!ignore) setData(d); })
      .catch((e) => { if (!ignore) setError(e instanceof Error ? e.message : "Nepoznata greška"); })
      .finally(() => { if (!ignore) setIsLoading(false); });
    return () => { ignore = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  return { data, error, isLoading, reload, setData };
}
