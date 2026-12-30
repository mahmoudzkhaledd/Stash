import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PropsWithChildren,
} from "react";
import {
  convertMinorAmountWithRates,
  isRateCacheStale,
  loadCachedExchangeRates,
  syncExchangeRates,
  type ExchangeRateMatrix,
} from "@/features/currency/exchange-rates";

type ExchangeRateContextValue = {
  rates: ExchangeRateMatrix | null;
  lastSyncedAt: string | null;
  isInitializing: boolean;
  isSyncing: boolean;
  syncError: string | null;
  syncRates: () => Promise<boolean>;
  reloadCachedRates: () => Promise<void>;
  convertMinorAmount: (
    amountMinor: number,
    from: string,
    to: string,
  ) => number;
};

const ExchangeRateContext = createContext<ExchangeRateContextValue>({
  rates: null,
  lastSyncedAt: null,
  isInitializing: true,
  isSyncing: false,
  syncError: null,
  syncRates: async () => false,
  reloadCachedRates: async () => {},
  convertMinorAmount: (amountMinor, from, to) =>
    convertMinorAmountWithRates(amountMinor, from, to, null),
});

export function ExchangeRateProvider({ children }: PropsWithChildren) {
  const [rates, setRates] = useState<ExchangeRateMatrix | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [isInitializing, setIsInitializing] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const mountedRef = useRef(true);
  const inFlightRef = useRef<Promise<boolean> | null>(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const syncRates = useCallback(async () => {
    if (inFlightRef.current) return inFlightRef.current;

    const syncPromise = (async () => {
      if (mountedRef.current) {
        setIsSyncing(true);
        setSyncError(null);
      }

      try {
        const cached = await syncExchangeRates();
        if (mountedRef.current) {
          setRates(cached.rates);
          setLastSyncedAt(cached.lastSyncedAt);
        }
        return true;
      } catch (error) {
        if (mountedRef.current) {
          setSyncError(
            error instanceof Error
              ? error.message
              : "Could not sync exchange rates",
          );
        }
        return false;
      } finally {
        if (mountedRef.current) setIsSyncing(false);
        inFlightRef.current = null;
      }
    })();

    inFlightRef.current = syncPromise;
    return syncPromise;
  }, []);

  const reloadCachedRates = useCallback(async () => {
    const cached = await loadCachedExchangeRates();
    if (!mountedRef.current) return;
    if (cached) {
      setRates(cached.rates);
      setLastSyncedAt(cached.lastSyncedAt);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    const initialize = async () => {
      const cached = await loadCachedExchangeRates();
      if (cancelled) return;

      if (cached) {
        setRates(cached.rates);
        setLastSyncedAt(cached.lastSyncedAt);
      }
      setIsInitializing(false);

      if (isRateCacheStale(cached?.lastSyncedAt)) {
        void syncRates();
      }
    };

    void initialize();
    return () => {
      cancelled = true;
    };
  }, [syncRates]);

  const convertMinorAmount = useCallback(
    (amountMinor: number, from: string, to: string) =>
      convertMinorAmountWithRates(amountMinor, from, to, rates),
    [rates],
  );

  const value = useMemo(
    () => ({
      rates,
      lastSyncedAt,
      isInitializing,
      isSyncing,
      syncError,
      syncRates,
      reloadCachedRates,
      convertMinorAmount,
    }),
    [
      rates,
      lastSyncedAt,
      isInitializing,
      isSyncing,
      syncError,
      syncRates,
      reloadCachedRates,
      convertMinorAmount,
    ],
  );

  return (
    <ExchangeRateContext.Provider value={value}>
      {children}
    </ExchangeRateContext.Provider>
  );
}

export function useExchangeRates() {
  return useContext(ExchangeRateContext);
}
