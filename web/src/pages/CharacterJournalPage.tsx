import { Link, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide";
import { JournalWorkspace } from "../components/journal/JournalWorkspace";
import { Icon } from "../components/ui/Icon";
import { SkeletonPage } from "../components/ui/Skeleton";
import { useCharacter } from "../features/characters/hooks";
import {
  useCharacterJournal,
  useCreateCharacterPage,
  useDeleteCharacterPage,
  useUpdateCharacterPage,
} from "../features/journal/hooks";

export function CharacterJournalPage() {
  const { id = "" } = useParams();
  const { data, isLoading: loadingCharacter } = useCharacter(id);
  const { data: journal, error, isLoading } = useCharacterJournal(id);
  const create = useCreateCharacterPage(id);
  const update = useUpdateCharacterPage(id);
  const remove = useDeleteCharacterPage(id);

  if (loadingCharacter || isLoading)
    return (
      <div className="page">
        <SkeletonPage />
      </div>
    );
  if (data?.access !== "FULL")
    return <div className="page text-ink-muted">No tienes acceso al diario de este personaje.</div>;
  return (
    <div className="page">
      <Link to={`/characters/${id}`} className="text-link mb-4">
        <Icon icon={ArrowLeft} size={15} />
        Volver a la ficha
      </Link>
      <JournalWorkspace
        title={`Diario de ${data.character.name}`}
        root={`/characters/${id}/journal`}
        journal={journal}
        error={error}
        create={create.mutateAsync}
        update={update.mutateAsync}
        remove={remove.mutateAsync}
        creating={create.isPending}
        saving={update.isPending}
        deleting={remove.isPending}
      />
    </div>
  );
}
