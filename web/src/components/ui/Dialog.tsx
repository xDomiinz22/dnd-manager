import { useEffect, useId, useRef, type ReactNode } from "react";
import { X } from "lucide";
import { Icon } from "./Icon";

export function Dialog({
  title,
  children,
  onDismiss,
}: {
  title: string;
  children: ReactNode;
  onDismiss: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    dialog.querySelector("input")?.focus();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      className="panel m-auto w-[min(27rem,calc(100%-2rem))] text-ink shadow-2xl backdrop:bg-abyss/70 backdrop:backdrop-blur-sm"
      onCancel={onDismiss}
      onClick={(event) => {
        if (event.target === event.currentTarget) onDismiss();
      }}
    >
      <div className="p-5 sm:p-7">
        <div className="mb-5 flex items-center justify-between gap-3">
          <h2 className="section-title" id={titleId}>
            {title}
          </h2>
          <button type="button" className="icon-btn -mr-2" onClick={onDismiss} aria-label="Cerrar">
            <Icon icon={X} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
