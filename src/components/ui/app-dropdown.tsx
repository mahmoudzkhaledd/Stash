import { useEffect, useState } from "react";
import { Modal, Pressable, ScrollView, View } from "react-native";
import { BottomSheet, RNHostView } from "@expo/ui";
import { SymbolView } from "expo-symbols";
import { AppText } from "./app-text";
import { useAppPalette } from "@/theme/use-app-palette";

export type AppDropdownOption = {
  value: string;
  label: string;
  icon?: React.ComponentProps<typeof SymbolView>["name"];
  disabled?: boolean;
  meta?: string;
};

type AppDropdownProps = {
  label: string;
  placeholder: string;
  value: string | null;
  options: AppDropdownOption[];
  onChange: (value: string) => void;
  triggerRef?: React.MutableRefObject<(() => void) | null>;
  hideTrigger?: boolean;
  presentation?: "modal" | "bottom-sheet";
};

export function AppDropdown({
  label,
  placeholder,
  value,
  options,
  onChange,
  triggerRef,
  hideTrigger = false,
  presentation = "modal",
}: AppDropdownProps) {
  const colors = useAppPalette();
  const [open, setOpen] = useState(false);
  const selected = options.find((option) => option.value === value);

  useEffect(() => {
    if (!triggerRef) return;
    triggerRef.current = () => setOpen(true);
    return () => {
      triggerRef.current = null;
    };
  }, [triggerRef]);

  const pickerContent = (
    <Pressable
      accessibilityRole="none"
      onPress={() => undefined}
      className="rounded-t-[28px] border-t border-stash-light-border bg-stash-light-surface px-5 pb-8 pt-4 dark:border-stash-dark-border dark:bg-stash-dark-surface"
    >
      <View className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-stash-light-border dark:bg-stash-dark-border" />
      <View className="mb-5 flex-row items-center justify-between">
        <AppText
          variant="headline"
          className="text-xl text-stash-light-text dark:text-stash-dark-text"
        >
          {label}
        </AppText>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close"
          onPress={() => setOpen(false)}
          className="h-11 w-11 items-center justify-center rounded-full bg-stash-light-subtle dark:bg-stash-dark-subtle"
        >
          <SymbolView
            name={{ ios: "xmark", android: "close", web: "close" }}
            tintColor={colors.text}
            size={18}
            style={{ width: 18, height: 18 }}
          />
        </Pressable>
      </View>

      <ScrollView
        style={{ maxHeight: 380 }}
        showsVerticalScrollIndicator={false}
        contentContainerClassName="gap-2 pb-2"
      >
        {options.map((option) => {
          const selectedOption = option.value === value;
          return (
            <Pressable
              key={option.value}
              accessibilityRole="button"
              disabled={option.disabled}
              onPress={() => {
                onChange(option.value);
                setOpen(false);
              }}
              className={`min-h-14 flex-row items-center justify-between rounded-[16px] border px-4 py-3 ${
                selectedOption
                  ? "border-stash-light-primary bg-stash-light-subtle dark:border-stash-dark-primary dark:bg-stash-dark-subtle"
                  : "border-transparent bg-stash-light-background dark:bg-stash-dark-background"
              }`}
              style={{ opacity: option.disabled ? 0.45 : 1 }}
            >
              <View className="min-w-0 flex-1 flex-row items-center gap-3 pr-3">
                {option.icon ? (
                  <View className="h-10 w-10 shrink-0 items-center justify-center rounded-[14px] bg-stash-light-subtle dark:bg-stash-dark-subtle">
                    <SymbolView
                      name={option.icon}
                      tintColor={colors.primary}
                      size={20}
                      style={{ width: 20, height: 20 }}
                    />
                  </View>
                ) : null}
                <View className="min-w-0 flex-1">
                  <AppText
                    variant="title"
                    className={
                      selectedOption
                        ? "text-base text-stash-light-primary dark:text-stash-dark-primary"
                        : "text-base text-stash-light-text dark:text-stash-dark-text"
                    }
                    numberOfLines={1}
                  >
                    {option.label}
                  </AppText>
                  {option.meta ? (
                    <AppText className="mt-1 text-xs text-stash-light-secondary dark:text-stash-dark-secondary">
                      {option.meta}
                    </AppText>
                  ) : null}
                </View>
              </View>
              {option.disabled ? (
                <AppText className="text-xs text-stash-light-secondary dark:text-stash-dark-secondary">
                  Used
                </AppText>
              ) : selectedOption ? (
                <SymbolView
                  name={{
                    ios: "checkmark.circle.fill",
                    android: "check_circle",
                    web: "check_circle",
                  }}
                  tintColor={colors.primary}
                  size={22}
                  style={{ width: 22, height: 22 }}
                />
              ) : null}
            </Pressable>
          );
        })}
      </ScrollView>
    </Pressable>
  );

  return (
    <View>
      {hideTrigger ? null : (
        <View className="gap-2">
          <AppText
            variant="caption"
            className="text-xs text-stash-light-secondary dark:text-stash-dark-secondary"
          >
            {label}
          </AppText>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={selected?.label ?? placeholder}
            onPress={() => setOpen(true)}
            className="min-h-14 flex-row items-center justify-between rounded-[16px] border border-stash-light-border bg-stash-light-background px-4 dark:border-stash-dark-border dark:bg-stash-dark-background"
          >
            <View className="flex-1 pr-3">
              <AppText
                variant="caption"
                className={
                  selected
                    ? "text-base text-stash-light-text dark:text-stash-dark-text"
                    : "text-base text-stash-light-secondary dark:text-stash-dark-secondary"
                }
                numberOfLines={1}
              >
                {selected?.label ?? placeholder}
              </AppText>
              {selected?.meta ? (
                <AppText
                  className="mt-1 text-xs text-stash-light-secondary dark:text-stash-dark-secondary"
                  numberOfLines={1}
                >
                  {selected.meta}
                </AppText>
              ) : null}
            </View>
            <View className="h-8 w-8 items-center justify-center rounded-full bg-stash-light-subtle dark:bg-stash-dark-subtle">
              <SymbolView
                name={{
                  ios: "chevron.down",
                  android: "expand_more",
                  web: "expand_more",
                }}
                tintColor={colors.secondaryText}
                size={18}
                style={{ width: 18, height: 18 }}
              />
            </View>
          </Pressable>
        </View>
      )}

      {presentation === "bottom-sheet" ? (
        <BottomSheet
          isPresented={open}
          onDismiss={() => setOpen(false)}
          showDragIndicator={false}
          containerColor={colors.surface}
          contentPadding={0}
        >
          <RNHostView matchContents={{ vertical: true, horizontal: false }}>
            {pickerContent}
          </RNHostView>
        </BottomSheet>
      ) : (
        <Modal
          visible={open}
          transparent
          animationType="slide"
          onRequestClose={() => setOpen(false)}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close chooser"
            onPress={() => setOpen(false)}
            className="flex-1 justify-end bg-black/40"
          >
            {pickerContent}
          </Pressable>
        </Modal>
      )}
    </View>
  );
}
