import type { ReactNode } from "react";
import { Compass, type IconNode } from "lucide";
import { Icon } from "./Icon";

export function EmptyState({
  title,
  description,
  action,
  icon = Compass,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  icon?: IconNode;
}) {
  return (
    <div className="empty-state">
      <Icon icon={icon} size={29} />
      <p className="font-display text-lg font-medium">{title}</p>
      {description && (
        <p className="mx-auto mt-1.5 max-w-md text-sm leading-relaxed text-ink-muted">
          {description}
        </p>
      )}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
