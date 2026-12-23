import { ChevronDown, ChevronRight, Earth, MapPin, Plus } from "lucide";
import { Icon } from "../ui/Icon";
import { useMemo, useState } from "react";
import type { MapSummary } from "@dnd-manager/shared";

interface MapTreeSidebarProps {
  maps: MapSummary[];
  selectedMapId: string | null;
  onSelect: (mapId: string) => void;
  isMaster: boolean;
  onAddMap: () => void;
}

const SIN_SECCION = "__sin_seccion__";

function groupByContinent(maps: MapSummary[]): Map<string, MapSummary[]> {
  const groups = new Map<string, MapSummary[]>();
  for (const map of maps) {
    const key = map.continent ?? SIN_SECCION;
    const list = groups.get(key) ?? [];
    list.push(map);
    groups.set(key, list);
  }
  return groups;
}

export function MapTreeSidebar({
  maps,
  selectedMapId,
  onSelect,
  isMaster,
  onAddMap,
}: MapTreeSidebarProps) {
  const world = maps.find((m) => m.isWorld) ?? null;
  const sections = useMemo(() => {
    const grouped = groupByContinent(maps.filter((m) => !m.isWorld));
    const continents = [...grouped.keys()].filter((k) => k !== SIN_SECCION).sort();
    if (grouped.has(SIN_SECCION)) continents.push(SIN_SECCION);
    return continents.map((key) => ({
      key,
      label: key === SIN_SECCION ? "Sin sección" : key,
      maps: [...(grouped.get(key) ?? [])].sort((a, b) => a.title.localeCompare(b.title)),
    }));
  }, [maps]);

  return (
    <div className="panel max-h-[45vh] w-full shrink-0 overflow-y-auto p-4 md:max-h-[70vh]">
      <h2 className="mb-3 font-display text-lg font-medium">Mapas</h2>

      {world && (
        <button
          type="button"
          onClick={() => onSelect(world.id)}
          className={`mb-1 flex w-full items-center gap-1.5 truncate rounded-sm px-2.5 py-2 text-left text-sm ${
            world.id === selectedMapId
              ? "bg-accent/10 font-medium text-accent"
              : "text-ink hover:bg-layer/60"
          }`}
        >
          <Icon icon={Earth} size={16} /> <span className="truncate">{world.title}</span>
        </button>
      )}

      <ul className="space-y-0.5">
        {sections.map((section) => (
          <ContinentSection
            key={section.key}
            label={section.label}
            maps={section.maps}
            selectedMapId={selectedMapId}
            onSelect={onSelect}
          />
        ))}
      </ul>

      {isMaster && (
        <button type="button" onClick={onAddMap} className="btn btn-ghost mt-3 w-full">
          <Icon icon={Plus} size={16} /> Añadir mapa
        </button>
      )}
    </div>
  );
}

function ContinentSection({
  label,
  maps,
  selectedMapId,
  onSelect,
}: {
  label: string;
  maps: MapSummary[];
  selectedMapId: string | null;
  onSelect: (mapId: string) => void;
}) {
  const [open, setOpen] = useState(true);
  return (
    <li>
      <div className="mt-2 flex items-center gap-2 px-2 py-2 text-sm font-semibold text-ink-muted">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="hover:text-accent"
          aria-expanded={open}
          aria-label={open ? "Colapsar" : "Expandir"}
        >
          <Icon icon={open ? ChevronDown : ChevronRight} size={15} />
        </button>
        <span className="truncate">{label}</span>
      </div>
      <div
        className={`grid transition-[grid-template-rows] duration-150 ease-out ${
          open ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
        }`}
      >
        <ul inert={!open} className="ml-2 overflow-hidden border-l border-rule pl-2">
          {maps.map((map) => (
            <li key={map.id}>
              <button
                type="button"
                onClick={() => onSelect(map.id)}
                className={`flex w-full items-center gap-1.5 truncate rounded-sm px-2.5 py-2 text-left text-sm ${
                  map.id === selectedMapId
                    ? "bg-accent/10 font-medium text-accent"
                    : "text-ink hover:bg-layer/60"
                }`}
              >
                <Icon icon={MapPin} size={14} />
                <span className="truncate">{map.title}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </li>
  );
}
