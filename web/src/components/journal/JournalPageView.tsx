import { Pencil, Trash2 } from "lucide";
import { Icon } from "../ui/Icon";
import { toErrorMessage, useToast } from "../ui/Toast";
import { useMemo, useState, type MouseEvent } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { JournalPageView as JournalPageViewData } from "@dnd-manager/shared";
import { updateJournalPageSchema, type UpdateJournalPageInput } from "@dnd-manager/shared";
import { JOURNAL_PAGE_LINK_PREFIX, renderJournalHtml } from "../../features/journal/render";
import { TextField } from "../ui/TextField";
import { TextAreaField } from "../ui/TextAreaField";
import { Button } from "../ui/Button";
import { ConfirmPanel } from "../ui/ConfirmPanel";

interface JournalPageViewProps {
  page: JournalPageViewData;
  titleToId: Map<string, string>;
  onNavigate: (pageId: string) => void;
  isDeleting: boolean;
  onSave: (input: UpdateJournalPageInput) => Promise<JournalPageViewData>;
  onDelete?: () => void;
  isSaving?: boolean;
}

export function JournalPageView({
  page,
  titleToId,
  onNavigate,
  isDeleting,
  onSave,
  onDelete,
  isSaving,
}: JournalPageViewProps) {
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<UpdateJournalPageInput>({
    resolver: zodResolver(updateJournalPageSchema),
    defaultValues: { title: page.title, bodyMarkdown: page.bodyMarkdown },
  });

  const html = useMemo(
    () => renderJournalHtml(page.bodyMarkdown, page.assets, titleToId),
    [page.bodyMarkdown, page.assets, titleToId],
  );

  function handleContentClick(e: MouseEvent<HTMLDivElement>) {
    const anchor = (e.target as HTMLElement).closest("a");
    if (!anchor) return;
    const href = anchor.getAttribute("href") ?? "";
    const marker = `#${JOURNAL_PAGE_LINK_PREFIX}`;
    if (href.startsWith(marker)) {
      e.preventDefault();
      onNavigate(href.slice(marker.length));
    }
  }

  async function onSubmit(values: UpdateJournalPageInput) {
    try {
      await onSave({ title: values.title ?? page.title, bodyMarkdown: values.bodyMarkdown ?? "" });
      setEditing(false);
      toast.success("Página guardada.");
    } catch (err) {
      toast.error(toErrorMessage(err, "No se pudo guardar la página."));
    }
  }

  if (editing) {
    return (
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="panel min-w-0 p-5 sm:p-8">
        <TextField
          label="Título"
          hideLabel
          className="font-display text-accent"
          error={errors.title?.message}
          {...register("title")}
        />
        <TextAreaField
          label="Contenido"
          hideLabel
          rows={16}
          className="font-mono text-sm"
          error={errors.bodyMarkdown?.message}
          {...register("bodyMarkdown")}
        />
        <div className="flex gap-2">
          <Button type="submit" isLoading={isSaving} loadingText="Guardando...">
            Guardar
          </Button>
          <Button variant="secondary" type="button" onClick={() => setEditing(false)}>
            Cancelar
          </Button>
        </div>
      </form>
    );
  }

  return (
    <div className="panel min-w-0 p-5 sm:p-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-rule pb-4">
        <h2 className="min-w-0 flex-1 font-display text-2xl font-medium tracking-tight">
          {page.title}
        </h2>
        <div className="flex shrink-0 items-center gap-1">
          <Button
            variant="ghost"
            onClick={() => {
              setConfirmingDelete(false);
              reset({ title: page.title, bodyMarkdown: page.bodyMarkdown });
              setEditing(true);
            }}
          >
            <Icon icon={Pencil} size={15} /> Editar
          </Button>
          {onDelete && (
            <button
              type="button"
              className="icon-btn hover:text-danger"
              aria-label="Borrar página"
              title="Borrar página"
              onClick={() => setConfirmingDelete((v) => !v)}
            >
              <Icon icon={Trash2} size={17} />
            </button>
          )}
        </div>
      </div>

      {confirmingDelete && onDelete && (
        <ConfirmPanel
          message={`Esto borra la página "${page.title}" por completo. No se puede deshacer.`}
          isLoading={isDeleting}
          confirmLabel="Confirmar borrado"
          onConfirm={onDelete}
          onCancel={() => setConfirmingDelete(false)}
          className="mb-3"
        />
      )}

      <div
        className="journal-prose text-ink"
        onClick={handleContentClick}
        // El HTML ya pasó por DOMPurify en renderJournalHtml.
        dangerouslySetInnerHTML={{ __html: html }}
      />

      {page.backlinks.length > 0 && (
        <div className="mt-6 border-t border-rule pt-3">
          <h2 className="mb-2 font-display text-xs tracking-wide text-ink-muted">
            Páginas que enlazan aquí
          </h2>
          <ul className="space-y-1">
            {page.backlinks.map((b) => (
              <li key={b.pageId}>
                <button
                  type="button"
                  onClick={() => onNavigate(b.pageId)}
                  className="text-sm text-accent hover:underline"
                >
                  {b.title}
                </button>
                {b.label && b.label !== b.title && (
                  <span className="ml-1 text-xs text-ink-muted">({b.label})</span>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
