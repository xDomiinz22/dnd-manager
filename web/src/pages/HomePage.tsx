import { Link } from "react-router-dom";
import { ArrowRight, BookOpen, Shield } from "lucide";
import { useAuth } from "../context/AuthContext";
import { MyGroups } from "../features/groups/GroupList";
import { GroupActions } from "../features/groups/GroupActions";
import { useMyCharacters } from "../features/characters/hooks";
import { PortraitCircle } from "../components/character/PortraitCircle";
import { EmptyState } from "../components/ui/EmptyState";
import { SkeletonPage } from "../components/ui/Skeleton";
import { Icon } from "../components/ui/Icon";

export function HomePage() {
  const { user } = useAuth();
  const { data: characters, isLoading, isError } = useMyCharacters();
  return (
    <div className="page">
      <div className="landscape home-hero">
        <img src="/art/valle.webp" alt="" />
        <p className="eyebrow">Mesa de juego</p>
        <h1>Hola, {user?.username}</h1>
        <GroupActions />
      </div>
      <div className="home-columns">
        <section>
          <div className="mb-4 flex items-center justify-between gap-2">
            <h2 className="section-title">Mis grupos</h2>
            <Link to="/groups" className="text-link">
              Ver todos <Icon icon={ArrowRight} size={15} />
            </Link>
          </div>
          <MyGroups />
        </section>
        <section>
          <div className="mb-4 flex items-center justify-between gap-2">
            <h2 className="section-title">Mis personajes</h2>
            <Link to="/characters" className="text-link">
              Ver todos <Icon icon={ArrowRight} size={15} />
            </Link>
          </div>
          {isLoading ? (
            <SkeletonPage rows={2} />
          ) : isError && !characters ? (
            <EmptyState title="No se han podido cargar tus fichas." />
          ) : characters?.length ? (
            <ul className="panel divide-y divide-rule">
              {characters.slice(0, 5).map((character) => (
                <li key={character.id} className="flex items-center gap-2 p-4">
                  <Link
                    to={`/characters/${character.id}`}
                    className="flex min-w-0 flex-1 items-center gap-3 hover:text-accent"
                  >
                    <PortraitCircle url={character.portraitUrl} name={character.name} size={46} />
                    <div className="min-w-0">
                      <h3 className="truncate">{character.name}</h3>
                      <p className="truncate text-[.82rem] text-ink-muted">
                        {character.className ?? "Sin clase"} · Nivel {character.level}
                      </p>
                    </div>
                  </Link>
                  <Link
                    to={`/characters/${character.id}/journal`}
                    className="icon-btn"
                    title="Diario personal"
                    aria-label={`Diario de ${character.name}`}
                  >
                    <Icon icon={BookOpen} />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              icon={Shield}
              title="Aún no tienes personajes"
              description="Cuando el máster te asigne una ficha, podrás abrirla aquí."
            />
          )}
        </section>
      </div>
    </div>
  );
}
