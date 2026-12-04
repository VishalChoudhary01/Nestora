import type { HTMLAttributes } from "react";
import {
  getStatusToneClasses,
  resolveStatusSemantic,
  type StatusDomain,
} from "@/lib/status";
import { StatusIcon } from "./status-icon";

export type StatusBadgeProps = Omit<
  HTMLAttributes<HTMLSpanElement>,
  "children"
> & {
  /** Domain-owned status group from lib/status.ts. */
  domain: StatusDomain;
  /** Server-authoritative or domain-derived state; unknown values fall back to Neutral. */
  state: string | null | undefined;
  /** Visible text is required so color is never the only status signal. */
  label: string;
  size?: "sm" | "md";
  /** Optional decorative border. Disabled by default because dark borders are low-contrast. */
  bordered?: boolean;
  /** Add a decorative icon when it improves recognition. */
  showIcon?: boolean;
};

const sizeClasses = {
  sm: "min-h-6 px-2 py-0.5 text-xs",
  md: "min-h-7 px-2.5 py-1 text-sm",
} as const;

/**
 * A presentation-only status badge.
 * It does not fetch data or infer domain/financial outcomes.
 */
export function StatusBadge({
  domain,
  state,
  label,
  size = "sm",
  bordered = false,
  showIcon = false,
  className,
  ...spanProps
}: StatusBadgeProps) {
  const semantic = resolveStatusSemantic(domain, state);
  const tone = getStatusToneClasses(domain, state);

  return (
    <span
      {...spanProps}
      className={[
        "inline-flex w-fit max-w-full items-center gap-1.5 rounded font-medium leading-5",
        sizeClasses[size],
        tone.foreground,
        tone.background,
        bordered ? `border ${tone.border}` : "",
        className ?? "",
      ]
        .filter(Boolean)
        .join(" ")}
      data-status={semantic}
    >
      {showIcon ? <StatusIcon status={semantic} size="sm" /> : null}
      <span>{label}</span>
    </span>
  );
}
