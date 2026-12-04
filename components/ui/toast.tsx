import type { HTMLAttributes, ReactNode } from "react";
import type { SemanticStatus } from "@/lib/status";
import { STATUS_TONE_CLASSES } from "@/lib/status";
import { StatusIcon } from "./status-icon";

export type StatusToastProps = Omit<
  HTMLAttributes<HTMLDivElement>,
  "children" | "role" | "title"
> & {
  variant: SemanticStatus;
  title: string;
  description?: ReactNode;
  /** Optional next step rendered by the owning feature. */
  action?: ReactNode;
};

/**
 * Presentational toast item with a live announcement role.
 * The caller owns visibility, stacking, timing and dismissal.
 */
export function StatusToast({
  variant,
  title,
  description,
  action,
  className,
  ...divProps
}: StatusToastProps) {
  const tone = STATUS_TONE_CLASSES[variant];
  const role = variant === "danger" ? "alert" : "status";
  const live = variant === "danger" ? "assertive" : "polite";

  return (
    <div
      {...divProps}
      aria-atomic="true"
      aria-live={live}
      className={[
        "flex items-start gap-3 rounded-lg border-l-4 p-4",
        variant === "success" ? "border-l-success" : "",
        variant === "warning" ? "border-l-warning" : "",
        variant === "danger" ? "border-l-danger" : "",
        variant === "info" ? "border-l-info" : "",
        variant === "neutral" ? "border-l-neutral" : "",
        tone.foreground,
        tone.background,
        className ?? "",
      ]
        .filter(Boolean)
        .join(" ")}
      data-status={variant}
      role={role}
    >
      <StatusIcon status={variant} />
      <div className="min-w-0 flex-1">
        <p className="font-semibold leading-6">{title}</p>
        {description ? (
          <div className="mt-1 text-sm leading-6">{description}</div>
        ) : null}
        {action ? <div className="mt-3">{action}</div> : null}
      </div>
    </div>
  );
}
