import { createElement } from "react";
import type { IconNode } from "lucide";

/** Trazo uniforme para los controles. El nombre accesible va en el botón o enlace. */
export function Icon({
  icon,
  size = 18,
  className,
}: {
  icon: IconNode;
  size?: number;
  className?: string;
}) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`shrink-0 ${className ?? ""}`}
    >
      {icon.map(([tag, attrs], i) => createElement(tag, { ...attrs, key: i }))}
    </svg>
  );
}
