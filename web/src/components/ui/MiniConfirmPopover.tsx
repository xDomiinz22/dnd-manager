import { Check, X } from "lucide";
import { Icon } from "./Icon";
import { useEffect, useRef, useState } from "react";
import { useCloseOnOutsideClick } from "../../lib/useCloseOnOutsideClick";

interface MiniConfirmPopoverProps {
  message: string;
  onConfirm: () => void;
  onCancel: () => void;
  isLoading?: boolean;
  className?: string;
}

/**
 * Confirmación flotante y compacta, anclada al elemento que la abre (debe
 * vivir dentro de un contenedor `relative`). Pensada para acciones puntuales
 * de una sola fila (p.ej. borrar un track) donde el `ConfirmPanel` a todo lo
 * ancho resulta desproporcionado. Se cierra al pulsar fuera o con Escape.
 */
export function MiniConfirmPopover({
  message,
  onConfirm,
  onCancel,
  isLoading,
  className = "",
}: MiniConfirmPopoverProps) {
  const ref = useRef<HTMLDivElement>(null);
  useCloseOnOutsideClick(ref, onCancel);
  // Solo entrada animada (fade + un pelín de escala) — el cierre lo decide
  // el padre desmontando este nodo (click fuera/Escape/confirmar), y para
  // algo tan pequeño y anclado no compensa la complejidad de retrasar ese
  // desmontaje para animar también la salida (sí se hace en modales más
  // grandes, ver useModalTransition).
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const raf = requestAnimationFrame(() => setVisible(true));
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <div
      ref={ref}
      role="dialog"
      aria-modal="true"
      className={`absolute right-0 top-full z-40 mt-1 w-max max-w-[220px] origin-top-right rounded-sm border border-rule bg-surface p-2 shadow-[0_4px_16px_-4px_rgba(0,0,0,0.3)] transition-[opacity,transform] duration-100 ${
        visible ? "scale-100 opacity-100" : "scale-95 opacity-0"
      } ${className}`}
    >
      <p className="mb-2 text-xs text-accent">{message}</p>
      <div className="flex justify-end gap-1.5">
        <button
          type="button"
          onClick={onCancel}
          disabled={isLoading}
          aria-label="Cancelar"
          className="flex h-6 w-6 items-center justify-center rounded-sm text-ink-muted transition-colors hover:bg-layer/60 hover:text-ink disabled:opacity-50"
        >
          <Icon icon={X} size={13} />
        </button>
        <button
          type="button"
          onClick={onConfirm}
          disabled={isLoading}
          aria-label="Confirmar borrado"
          className="flex h-6 w-6 items-center justify-center rounded-sm bg-danger text-xs text-on-accent transition-colors hover:bg-accent disabled:opacity-50"
        >
          {isLoading ? "…" : <Icon icon={Check} size={13} />}
        </button>
      </div>
    </div>
  );
}
