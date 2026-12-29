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
import { Pressable, View } from "react-native";
import { SymbolView } from "expo-symbols";
import { AppText } from "@/components/ui/app-text";
import { useAppPalette } from "@/theme/use-app-palette";

type ToastVariant = "success" | "error";

type ToastContextValue = {
  showToast: (message: string, variant?: ToastVariant) => void;
};

const ToastContext = createContext<ToastContextValue>({
  showToast: () => undefined,
});

export function ToastProvider({ children }: PropsWithChildren) {
  const colors = useAppPalette();
  const [toast, setToast] = useState<{
    message: string;
    variant: ToastVariant;
  } | null>(null);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, []);

  const showToast = useCallback(
    (message: string, variant: ToastVariant = "success") => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      setToast({ message, variant });
      timeoutRef.current = setTimeout(() => setToast(null), 3200);
    },
    [],
  );

  const dismissToast = useCallback(() => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    timeoutRef.current = null;
    setToast(null);
  }, []);

  const value = useMemo(() => ({ showToast }), [showToast]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      {toast ? (
        <View className="absolute bottom-10 left-5 right-5 z-50">
          <View className="min-h-14 flex-row items-center gap-3 rounded-[20px] border border-stash-light-border bg-stash-light-surface px-4 py-3 dark:border-stash-dark-border dark:bg-stash-dark-surface">
            <View className="h-10 w-10 items-center justify-center rounded-full bg-stash-light-subtle dark:bg-stash-dark-subtle">
              <SymbolView
                name={
                  toast.variant === "success"
                    ? {
                        ios: "checkmark",
                        android: "check",
                        web: "check",
                      }
                    : {
                        ios: "exclamationmark.triangle",
                        android: "error",
                        web: "error",
                      }
                }
                tintColor={colors.primary}
                size={18}
                style={{ width: 18, height: 18 }}
              />
            </View>
            <AppText
              variant="caption"
              className="flex-1 text-sm"
              style={{ color: colors.text }}
            >
              {toast.message}
            </AppText>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Dismiss notification"
              onPress={dismissToast}
              className="h-11 w-11 items-center justify-center rounded-full"
            >
              <SymbolView
                name={{
                  ios: "xmark",
                  android: "close",
                  web: "close",
                }}
                tintColor={colors.secondaryText}
                size={18}
                style={{ width: 18, height: 18 }}
              />
            </Pressable>
          </View>
        </View>
      ) : null}
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}
