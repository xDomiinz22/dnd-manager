import { useState } from "react";
import { Search, UsersRound } from "lucide";
import { GroupActions } from "../features/groups/GroupActions";
import { GroupList } from "../features/groups/GroupList";
import { useGroups } from "../features/groups/hooks";
import { EmptyState } from "../components/ui/EmptyState";
import { ChapterHeading } from "../components/ui/ChapterHeading";
import { SkeletonPage } from "../components/ui/Skeleton";
import { TextField } from "../components/ui/TextField";
import { Icon } from "../components/ui/Icon";
import { normalizeSearch } from "../lib/text";

export function GroupsPage() {
  const { data: groups, isLoading, isError } = useGroups();
  const [query, setQuery] = useState("");
  const filtered = groups?.filter((g) =>
    normalizeSearch(g.name).includes(normalizeSearch(query.trim())),
  );
  return (
    <div className="page">
      <ChapterHeading action={<GroupActions />}>Mis grupos</ChapterHeading>
      {isLoading && <SkeletonPage rows={2} />}
      {isError && !groups && <EmptyState title="No se han podido cargar los grupos." />}
      {groups?.length === 0 && (
        <EmptyState
          icon={UsersRound}
          title="Aún no perteneces a ningún grupo"
          description="Crea un grupo para dirigir tu campaña o pide un código de invitación para unirte a la mesa."
        />
      )}
      {groups && groups.length > 0 && (
        <>
          <div className="relative mb-6 max-w-sm">
            <Icon
              icon={Search}
              className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-ink-muted"
            />
            <TextField
              label="Buscar grupo"
              hideLabel
              type="search"
              value={query}
              className="pl-10"
              placeholder="Buscar por nombre"
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          {filtered?.length ? (
            <GroupList groups={filtered} />
          ) : (
            <EmptyState title="No hay grupos que coincidan con la búsqueda." />
          )}
        </>
      )}
    </div>
  );
}
