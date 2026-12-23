import { BookOpen, CopyPlus, Shield, UsersRound } from "lucide";
import { Icon } from "../components/ui/Icon";
import { useState } from "react";
import { Link } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { duplicateCharacterSchema, type DuplicateCharacterInput } from "@dnd-manager/shared";
import { useGroups } from "../features/groups/hooks";
import { useDuplicateCharacter, useMyCharacters } from "../features/characters/hooks";
import { PortraitCircle } from "../components/character/PortraitCircle";
import { Button } from "../components/ui/Button";
import { SelectField } from "../components/ui/SelectField";
import { EmptyState } from "../components/ui/EmptyState";
import { ChapterHeading } from "../components/ui/ChapterHeading";
import { SkeletonPage } from "../components/ui/Skeleton";
import { toErrorMessage, useToast } from "../components/ui/Toast";

export function MyCharactersPage() {
  const { data: characters, isLoading, isError } = useMyCharacters();
  const { data: groups } = useGroups();
  const [duplicatingId, setDuplicatingId] = useState<string | null>(null);

  return (
    <div className="page">
      <ChapterHeading>Mis personajes</ChapterHeading>

      {isLoading && <SkeletonPage />}
      {isError && !characters && <EmptyState title="No se han podido cargar tus personajes." />}

      {!isLoading && characters?.length === 0 && (
        <EmptyState
          title="Todavía no tienes personajes."
          icon={Shield}
          description="El máster puede importar tu ficha de Foundry desde la página del grupo."
          action={
            <Link className="btn btn-secondary" to="/groups">
              <Icon icon={UsersRound} size={16} />
              Ir a mis grupos
            </Link>
          }
        />
      )}

      <ul className="grid items-start gap-5 lg:grid-cols-2">
        {characters?.map((c) => (
          <li key={c.id} className="panel min-w-0 p-4 sm:p-5">
            <Link
              to={`/characters/${c.id}`}
              className="flex items-center gap-4 rounded-sm hover:text-accent"
            >
              <PortraitCircle url={c.portraitUrl} name={c.name} size={76} />
              <div className="min-w-0 flex-1">
                <p className="eyebrow">Nivel {c.level}</p>
                <h2 className="section-title my-1">{c.name}</h2>
                <p className="text-sm text-ink-muted [overflow-wrap:anywhere]">
                  {c.classes.length > 1
                    ? c.classes.map((cl) => `${cl.name} ${cl.level}`).join(" / ")
                    : (c.className ?? c.classes[0]?.name ?? "Sin clase")}
                </p>
              </div>
            </Link>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-rule pt-3">
              <Link
                to={`/groups/${c.groupId}`}
                className="flex min-w-0 flex-1 items-center gap-2 text-sm text-ink-muted hover:text-ink"
              >
                <Icon icon={UsersRound} size={16} />
                <span className="truncate">{c.groupName}</span>
              </Link>
              <Link to={`/characters/${c.id}/journal`} className="btn btn-ghost">
                <Icon icon={BookOpen} size={16} /> Diario
              </Link>
              <button
                type="button"
                className="icon-btn"
                title="Añadir a otro grupo"
                aria-label={`Añadir ${c.name} a otro grupo`}
                aria-expanded={duplicatingId === c.id}
                onClick={() => setDuplicatingId(duplicatingId === c.id ? null : c.id)}
              >
                <Icon icon={CopyPlus} />
              </button>
            </div>

            {duplicatingId === c.id && (
              <DuplicateForm
                characterId={c.id}
                currentGroupId={c.groupId}
                groups={groups ?? []}
                onDone={() => setDuplicatingId(null)}
              />
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

interface DuplicateFormProps {
  characterId: string;
  currentGroupId: string;
  groups: { id: string; name: string }[];
  onDone: () => void;
}

function DuplicateForm({ characterId, currentGroupId, groups, onDone }: DuplicateFormProps) {
  const otherGroups = groups.filter((g) => g.id !== currentGroupId);
  const duplicate = useDuplicateCharacter(characterId);
  const toast = useToast();
  const { register, handleSubmit } = useForm<DuplicateCharacterInput>({
    resolver: zodResolver(duplicateCharacterSchema),
    defaultValues: { targetGroupId: otherGroups[0]?.id ?? "" },
  });

  if (otherGroups.length === 0) {
    return <p className="mt-3 text-sm text-ink-muted">No perteneces a ningún otro grupo.</p>;
  }

  function onSubmit(values: DuplicateCharacterInput) {
    duplicate.mutate(values, {
      onSuccess: () => {
        toast.success("Personaje añadido al otro grupo.");
        onDone();
      },
      onError: (err) => toast.error(toErrorMessage(err, "No se pudo duplicar el personaje.")),
    });
  }

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      className="mt-3 flex flex-wrap items-end gap-2 border-t border-rule pt-3"
    >
      <SelectField
        label="Añadir a otro grupo"
        wrapperClassName="mb-0 min-w-0 flex-1"
        {...register("targetGroupId")}
      >
        {otherGroups.map((g) => (
          <option key={g.id} value={g.id}>
            {g.name}
          </option>
        ))}
      </SelectField>
      <Button type="submit" isLoading={duplicate.isPending} loadingText="Duplicando...">
        Duplicar
      </Button>
    </form>
  );
}
