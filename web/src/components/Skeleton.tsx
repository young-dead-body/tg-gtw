import type { HTMLAttributes } from "react";

function cx(...parts: (string | false | null | undefined)[]): string {
  return parts.filter(Boolean).join(" ");
}

interface SkeletonProps extends HTMLAttributes<HTMLDivElement> {
  className?: string;
}

/**
 * Base loading block: flat, 4px radius, pulse by default.
 * Motion is disabled globally under prefers-reduced-motion.
 */
export function Skeleton({ className, ...props }: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={cx("rounded-[4px] bg-active animate-pulse", className)}
      {...props}
    />
  );
}

interface SkeletonTextProps {
  lines?: number;
  className?: string;
  lineClassName?: string;
}

export function SkeletonText({ lines = 1, className, lineClassName }: SkeletonTextProps) {
  return (
    <div className={cx("space-y-2", className)}>
      {Array.from({ length: lines }).map((_, i) => (
        <Skeleton
          key={i}
          className={cx("h-3", i === lines - 1 && lines > 1 ? "w-2/3" : "w-full", lineClassName)}
        />
      ))}
    </div>
  );
}

interface SkeletonHeadingProps {
  className?: string;
  widthClassName?: string;
}

export function SkeletonHeading({ className, widthClassName = "w-40" }: SkeletonHeadingProps) {
  return <Skeleton className={cx("h-5", widthClassName, className)} />;
}

interface SkeletonCardProps {
  className?: string;
  children?: React.ReactNode;
}

export function SkeletonCard({ className, children }: SkeletonCardProps) {
  return <div className={cx("card", className)}>{children}</div>;
}

interface SkeletonRowProps {
  columns?: number;
  className?: string;
}

export function SkeletonRow({ columns = 6, className }: SkeletonRowProps) {
  return (
    <div className={cx("flex items-center gap-4 px-4 py-3", className)}>
      {Array.from({ length: columns }).map((_, i) => (
        <Skeleton key={i} className={cx("h-3", i === 0 ? "w-1/4" : "flex-1")} />
      ))}
    </div>
  );
}
