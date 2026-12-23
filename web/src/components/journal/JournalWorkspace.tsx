import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { BookOpen, Plus, Upload } from "lucide";
import type {
  CreateJournalPageInput,
  Journal,
  JournalPageView as Page,
  UpdateJournalPageInput,
} from "@dnd-manager/shared";
import { useJournalPage } from "../../features/journal/hooks";
import { buildTitleIndex } from "../../features/journal/render";
import { ChapterHeading } from "../ui/ChapterHeading";
import { EmptyState } from "../ui/EmptyState";
import { Button } from "../ui/Button";
import { Icon } from "../ui/Icon";
import { SkeletonText } from "../ui/Skeleton";
import { toErrorMessage, useToast } from "../ui/Toast";
import { JournalTreeSidebar } from "./JournalTreeSidebar";
import { JournalPageView } from "./JournalPageView";
import { ImportJournalZipForm } from "./ImportJournalZipForm";
import { NewJournalPageForm } from "./NewJournalPageForm";

interface JournalWorkspaceProps {
  title: string;
  root: string;
  /** null: el diario aún no tiene páginas; undefined: no se ha podido cargar. */
  journal: Journal | null | undefined;
  error: Error | null;
  importGroupId?: string;
  create: (input: CreateJournalPageInput) => Promise<Page>;
  update: (params: { pageId: string; input: UpdateJournalPageInput }) => Promise<Page>;
  remove: (pageId: string) => Promise<void>;
  creating: boolean;
  saving: boolean;
  deleting: boolean;
}

export function JournalWorkspace({
  title,
  root,
  journal,
  error,
  importGroupId,
  create,
  update,
  remove,
  creating,
  saving,
  deleting,
}: JournalWorkspaceProps) {
  const { pageId } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const [dialog, setDialog] = useState<"new" | "import" | null>(null);
  const selectedId = pageId ?? journal?.pages[0]?.id ?? null;
  const { data: page, isLoading } = useJournalPage(selectedId);

  // Con datos en caché, un refresco fallido no debe tapar la página ni sus formularios.
  if (error && journal === undefined) {
    return <EmptyState title="No se ha podido abrir el diario" description={error.message} />;
  }

  function goToPage(id: string) {
    navigate(`${root}/${id}`);
  }

  async function handleCreate(input: CreateJournalPageInput) {
    try {
      const created = await create(input);
      setDialog(null);
      goToPage(created.id);
      toast.success("Página creada.");
    } catch (err) {
      toast.error(toErrorMessage(err, "No se pudo crear la página."));
    }
  }

  async function handleDelete() {
    if (!page) return;
    try {
      await remove(page.id);
      navigate(root, { replace: true });
      toast.success("Página borrada.");
    } catch (err) {
      toast.error(toErrorMessage(err, "No se pudo borrar la página."));
    }
  }

  return (
    <>
      <ChapterHeading
        action={
          <div className="flex flex-wrap gap-2">
            {importGroupId && dialog !== "new" && (
              <Button
                variant="ghost"
                onClick={() => setDialog(dialog === "import" ? null : "import")}
              >
                <Icon icon={Upload} size={16} /> {dialog === "import" ? "Cerrar" : "Importar .zip"}
              </Button>
            )}
            {!dialog && (
              <Button onClick={() => setDialog("new")}>
                <Icon icon={Plus} size={16} /> Nueva página
              </Button>
            )}
          </div>
        }
      >
        {title}
      </ChapterHeading>
      {dialog === "import" && importGroupId && (
        <ImportJournalZipForm
          groupId={importGroupId}
          onDone={() => {
            setDialog(null);
            navigate(root, { replace: true });
          }}
        />
      )}
      {dialog === "new" && (
        <NewJournalPageForm
          isPending={creating}
          onCreate={handleCreate}
          onDone={() => setDialog(null)}
        />
      )}
      {journal?.pages.length ? (
        <div className="journal-layout">
          <JournalTreeSidebar
            title={journal.title}
            nodes={journal.pages}
            selectedId={selectedId}
            onSelect={goToPage}
          />
          {page ? (
            <JournalPageView
              key={page.id}
              page={page}
              titleToId={buildTitleIndex(journal)}
              onNavigate={goToPage}
              isSaving={saving}
              isDeleting={deleting}
              onSave={(input) => update({ pageId: page.id, input })}
              onDelete={handleDelete}
            />
          ) : isLoading ? (
            <SkeletonText lines={5} />
          ) : (
            <EmptyState
              title="No se ha podido abrir la página."
              description="Selecciona otra página en el índice."
            />
          )}
        </div>
      ) : (
        !dialog && (
          <EmptyState
            icon={BookOpen}
            title="Tu diario está en blanco"
            description="Crea la primera página para guardar tus notas. Usa [[título de la página]] para enlazar historias, lugares y personajes."
          />
        )
      )}
    </>
  );
}
