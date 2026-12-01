import type { SemanticStatus } from "@/lib/status";

type StatusIconProps = {
  status: SemanticStatus;
  size?: "sm" | "md";
};

const sizeClasses = {
  sm: "size-3.5",
  md: "size-5",
} as const;

/** Decorative status glyph. The adjacent visible label carries the meaning. */
export function StatusIcon({ status, size = "md" }: StatusIconProps) {
  return (
    <svg
      aria-hidden="true"
      className={`shrink-0 ${sizeClasses[size]}`}
      fill="none"
      focusable="false"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.8"
      viewBox="0 0 24 24"
    >
      {status === "success" && (
        <path d="m5.5 12.5 4.1 4.1L18.5 7.5" />
      )}

      {status === "warning" && (
        <>
          <path d="M12 4 21 20H3L12 4Z" />
          <path d="M12 9v4.5" />
          <path d="M12 16.5h.01" />
        </>
      )}

      {status === "danger" && (
        <>
          <path d="m18 6-12 12" />
          <path d="m6 6 12 12" />
        </>
      )}

      {status === "info" && (
        <>
          <circle cx="12" cy="12" r="8.5" />
          <path d="M12 11v5" />
          <path d="M12 8h.01" />
        </>
      )}

      {status === "neutral" && (
        <>
          <circle cx="12" cy="12" r="8.5" />
          <path d="M8 12h8" />
        </>
      )}
    </svg>
  );
}
