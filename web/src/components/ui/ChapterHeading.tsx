import type { ReactNode } from "react";

interface ChapterHeadingProps {
  children: ReactNode;
  /** Acción o metadato secundario a la derecha del título (ej. un link de "Diario →"). */
  action?: ReactNode;
  as?: "h1" | "h2";
  className?: string;
}

export function ChapterHeading({
  children,
  action,
  as: Tag = "h1",
  className = "",
}: ChapterHeadingProps) {
  return (
    <div className={`page-heading ${className}`}>
      <Tag className={Tag === "h2" ? "section-title" : undefined}>{children}</Tag>
      {action}
    </div>
  );
}
