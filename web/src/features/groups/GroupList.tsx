import { Link } from "react-router-dom";
import type { GroupSummary } from "@dnd-manager/shared";
import { BookOpen, ChevronRight, Crown, Map, Music2, Shield, UsersRound } from "lucide";
import { Icon } from "../../components/ui/Icon";
import { EmptyState } from "../../components/ui/EmptyState";
import { SkeletonPage } from "../../components/ui/Skeleton";
import { useGroups } from "./hooks";
import { groupCover } from "./groupCover";

export function GroupList({
  groups,
  compact = false,
}: {
  groups: GroupSummary[];
  compact?: boolean;
}) {
  return (
    <ul className={compact ? "space-y-3" : "group-grid"}>
      {groups.map((group) => {
        const path = `/groups/${group.id}`;
        const master = group.role === "MASTER";
        return (
          <li key={group.id} className={`group-card panel ${compact ? "compact" : ""}`}>
            <Link to={path} className="group-card-link">
              <img src={groupCover(group.id)} alt="" />
              <div className="min-w-0">
                <h3
                  className="line-clamp-2 font-display font-semibold leading-snug"
                  title={group.name}
                >
                  {group.name}
                </h3>
                <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[.8rem] text-ink-muted">
                  <span className="flex items-center gap-1.5 text-accent">
                    <Icon icon={master ? Crown : Shield} size={14} />
                    {master ? "Máster" : "Jugador"}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <Icon icon={UsersRound} size={14} />
                    {group.memberCount} {group.memberCount === 1 ? "miembro" : "miembros"}
                  </span>
                </div>
              </div>
              <Icon icon={ChevronRight} className="ml-auto text-ink-muted" />
            </Link>
            <nav aria-label={`Accesos a ${group.name}`}>
              <Link to={`${path}/journal`} title="Diario">
                <Icon icon={BookOpen} size={17} />
                <span>Diario</span>
              </Link>
              <Link to={`${path}/map`} title="Mapas">
                <Icon icon={Map} size={17} />
                <span>Mapas</span>
              </Link>
              <Link to={`${path}/music`} title="Música">
                <Icon icon={Music2} size={17} />
                <span>Música</span>
              </Link>
            </nav>
          </li>
        );
      })}
    </ul>
  );
}

export function MyGroups() {
  const { data: groups, isLoading, isError } = useGroups();
  if (isLoading) return <SkeletonPage rows={2} />;
  if (isError && !groups) return <EmptyState title="No se han podido cargar tus grupos." />;
  if (!groups?.length)
    return (
      <EmptyState
        icon={UsersRound}
        title="Tu primera mesa"
        description="Crea un grupo para dirigir una campaña o únete con el código que te pase tu máster."
      />
    );
  return <GroupList groups={groups.slice(0, 4)} compact />;
}
