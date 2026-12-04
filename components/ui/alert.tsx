import type { HTMLAttributes, ReactNode } from "react";
import type { SemanticStatus } from "@/lib/status";
import { STATUS_TONE_CLASSES } from "@/lib/status";
import { StatusIcon } from "./status-icon";

export type StatusAlertProps = Omit<
  HTMLAttributes<HTMLDivElement>,
  "children" | "role" | "title"
> & {
  variant: SemanticStatus;
  title: string;
  description: ReactNode;
  /** Optional next step rendered by the owning feature. */
  action?: ReactNode;
};

const accentClasses: Record<SemanticStatus, string> = {
  success: "border-l-success",
  warning: "border-l-warning",
  danger: "border-l-danger",
  info: "border-l-info",
  neutral: "border-l-neutral",
};

/**
 * Inline status feedback. Danger is announced assertively; other statuses
 * are announced politely. The action and all business decisions stay outside.
 */
export function StatusAlert({
  variant,
  title,
  description,
  action,
  className,
  ...divProps
}: StatusAlertProps) {
  const tone = STATUS_TONE_CLASSES[variant];
  const role = variant === "danger" ? "alert" : "status";
  const live = variant === "danger" ? "assertive" : "polite";

  return (
    <div
      {...divProps}
      aria-atomic="true"
      aria-live={live}
      className={[
        "flex items-start gap-3 rounded-lg border-l-4 px-4 py-3",
        accentClasses[variant],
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
        <div className="mt-1 text-sm leading-6">{description}</div>
        {action ? <div className="mt-3">{action}</div> : null}
      </div>
    </div>
  );
}
