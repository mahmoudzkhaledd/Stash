import { View } from "react-native";

type SkeletonProps = {
  className?: string;
};

export function Skeleton({ className = "" }: SkeletonProps) {
  return (
    <View
      className={`animate-pulse rounded-[16px] bg-stash-light-subtle dark:bg-stash-dark-subtle ${className}`}
    />
  );
}

export function PageSkeleton() {
  return (
    <View className="flex-1 bg-stash-light-background px-5 pt-8 dark:bg-stash-dark-background">
      <View className="flex-row items-center justify-between">
        <View className="gap-2">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-8 w-40" />
        </View>
        <Skeleton className="h-12 w-12 rounded-full" />
      </View>

      <Skeleton className="mt-6 h-40 w-full rounded-[28px]" />
      <View className="mt-3 flex-row gap-3">
        <Skeleton className="h-14 flex-1 rounded-full" />
        <Skeleton className="h-14 flex-1 rounded-full" />
      </View>

      <View className="mt-8 gap-4">
        <View className="flex-row items-center justify-between">
          <Skeleton className="h-6 w-28" />
          <Skeleton className="h-11 w-11 rounded-full" />
        </View>
        <Skeleton className="h-20 w-full rounded-[24px]" />
        <Skeleton className="h-20 w-full rounded-[24px]" />
      </View>
    </View>
  );
}
