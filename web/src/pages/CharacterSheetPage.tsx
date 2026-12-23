// Esta página trabaja con el objeto `system`/`items` crudo del export de Foundry,
// que no tiene tipos: usamos `any` deliberadamente al indexar esos datos.
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  SPELL_SLOT_LEVELS,
  updateHpSchema,
  type AbilityKey,
  type CharacterFull,
  type SpellSlotLevel,
  type SpellSlots,
  type UpdateHpInput,
} from "@dnd-manager/shared";
import {
  useCharacter,
  useResetHp,
  useSetRollOverride,
  useUpdateHp,
  useUpdateSpellSlot,
} from "../features/characters/hooks";
import { useCreateRoll } from "../features/dice/hooks";
import { useDiceOverlay } from "../features/dice/DiceOverlay";
import { useChatSession } from "../features/chat/hooks";
import { useGroupDetail } from "../features/groups/hooks";
import { getRollableActions, type RollableAction } from "../features/characters/rollableActions";
import { AttackRollButton, DamageRollButton } from "../features/chat/CharacterRollMenu";
import { Button } from "../components/ui/Button";
import { TextField } from "../components/ui/TextField";
import { PortraitCircle } from "../components/character/PortraitCircle";
import { CharacterImageManager } from "../components/character/CharacterImageManager";
import { ItemDetailModal } from "../components/character/ItemDetailModal";
import { SkeletonPage } from "../components/ui/Skeleton";
import { toErrorMessage, useToast } from "../components/ui/Toast";
import { MorphIcon } from "morphicons/react";
import {
  BookOpen,
  Check,
  Dices,
  Eye,
  Footprints,
  Heart,
  Medal,
  Minus,
  Pencil,
  Plus,
  Search,
  Shield,
  Star,
  X,
  type IconNode,
} from "lucide";
import { Icon } from "../components/ui/Icon";
import { normalizeSearch } from "../lib/text";
import {
  ABILITY_FULL_LABELS,
  ABILITY_LABELS,
  SKILL_LABELS,
  formatModifier,
  itemsOfType,
  sanitizeHtml,
} from "../features/characters/foundryDisplay";

const ABILITY_KEYS: AbilityKey[] = ["str", "dex", "con", "int", "wis", "cha"];
// Tipos de item de Foundry que tiene sentido encontrar por nombre (deja fuera
// cosas sin nombre útil para buscar, como configuraciones internas).
const SEARCHABLE_TYPES = [
  "weapon",
  "equipment",
  "consumable",
  "container",
  "loot",
  "feat",
  "class",
  "subclass",
  "race",
  "background",
  "spell",
];
const SEARCH_CATEGORY_LABELS: Record<string, string> = {
  weapon: "Arma",
  equipment: "Equipo",
  consumable: "Consumible",
  container: "Contenedor",
  loot: "Botín",
  feat: "Dote/Rasgo",
  class: "Clase",
  subclass: "Subclase",
  race: "Especie",
  background: "Trasfondo",
};
const TABS = ["Resumen", "Habilidades", "Inventario", "Rasgos", "Conjuros", "Biografía"] as const;
type Tab = (typeof TABS)[number];

export function CharacterSheetPage() {
  const { id } = useParams<{ id: string }>();
  const { data, isLoading, isError, error } = useCharacter(id!);

  if (isLoading) {
    return (
      <div className="page page-narrow">
        <SkeletonPage rows={4} />
      </div>
    );
  }
  // Con datos en caché, un refresco fallido no debe tapar la página ni sus formularios.
  if (isError && !data) {
    return <div className="page page-narrow text-danger">{(error as Error).message}</div>;
  }
  if (!data) return null;

  if (data.access === "LIMITED") {
    return (
      <div className="mx-auto max-w-sm px-6 py-16 text-center">
        <div className="flex justify-center">
          <PortraitCircle url={data.character.portraitUrl} name={data.character.name} size={128} />
        </div>
        <h1 className="mt-4 font-display text-xl tracking-wide text-accent">
          {data.character.name}
        </h1>
        <p className="mt-2 text-sm text-ink-muted">
          Solo puedes ver el nombre y la foto de este personaje.
        </p>
      </div>
    );
  }

  return <FullCharacterSheet character={data.character} />;
}

function FullCharacterSheet({ character }: { character: CharacterFull }) {
  const [tab, setTab] = useState<Tab>("Resumen");
  const [query, setQuery] = useState("");
  const system = (character.rawSystem ?? {}) as Record<string, any>;
  const details = system.details ?? {};
  const attributes = system.attributes ?? {};
  const abilities = system.abilities ?? {};
  const toast = useToast();
  const createRoll = useCreateRoll(character.groupId);
  const { rollPhysics } = useDiceOverlay();
  const { data: session } = useChatSession(character.groupId);
  const { data: groupDetail } = useGroupDetail(character.groupId);
  const canRoll = !!session;
  const setRollOverride = useSetRollOverride(character.id);
  const handleSaveOverride = (key: string, formula: string) =>
    setRollOverride.mutate({ key, formula });
  const handleClearOverride = (key: string) => setRollOverride.mutate({ key, formula: null });

  const actionsByItem = new Map<string, RollableAction[]>();
  for (const action of getRollableActions(character.items, character)) {
    actionsByItem.set(action.itemId, [...(actionsByItem.get(action.itemId) ?? []), action]);
  }

  async function handleRoll(label: string, formula: string) {
    if (!canRoll) {
      toast.error("Las tiradas se activan al iniciar la partida en el chat.");
      return;
    }
    // La física de los dados 3D decide el resultado real en este mismo
    // dispositivo (ver DiceOverlay.rollPhysics) — si no se pudo animar
    // (reduced-motion, sin WebGL...), se manda sin `rolls` y tira el
    // servidor como fallback.
    const physics = await rollPhysics({
      formula,
      label,
      characterName: character.name,
      themeColor: groupDetail?.diceThemeColor ?? null,
    });
    createRoll.mutate(
      { characterId: character.id, label, formula, rolls: physics?.rolls },
      {
        onError: (err) => toast.error(toErrorMessage(err, "No se pudo tirar los dados.")),
      },
    );
  }

  const ac = character.derived.armorClass.override ?? character.derived.armorClass.computed;
  const hpMax = character.derived.hitPoints.override ?? character.derived.hitPoints.max;
  const speed = attributes.movement?.walk
    ? `${attributes.movement.walk} ${attributes.movement.units ?? "ft"}`
    : "—";
  const classLine =
    character.classes.length > 0
      ? character.classes.map((c) => `${c.name} ${c.level}`).join(" / ")
      : `${character.className ?? "Sin clase"} ${character.level}`;

  return (
    <div className="page page-narrow">
      <div className="sheet-header panel">
        <div className="sheet-identity">
          <div className="relative shrink-0">
            <PortraitCircle
              url={character.portraitUrl}
              name={character.name}
              sizeClassName="size-20 sm:size-24"
            />
            <CharacterImageManager
              characterId={character.id}
              portraitAssetId={character.portraitAssetId}
            />
          </div>
          <div className="min-w-0 flex-1">
            <p className="eyebrow">{character.species ?? "Personaje"}</p>
            <h1 className="mt-1 mb-1.5 font-display text-2xl font-medium tracking-tight sm:text-3xl">
              {character.name}
            </h1>
            <p className="text-sm text-ink-muted">
              {classLine}
              {character.subclassName ? ` · ${character.subclassName}` : ""}
            </p>
          </div>
          <Link to={`/characters/${character.id}/journal`} className="btn btn-ghost">
            <Icon icon={BookOpen} size={16} />
            Diario personal
          </Link>
        </div>
        <div className="sheet-stats">
          <HpStat characterId={character.id} current={character.currentHp} max={hpMax} />
          <Stat icon={Shield} label="CA" value={ac != null ? String(ac) : "—"} />
          <Stat icon={Star} label="Nivel" value={String(character.level)} />
          <Stat icon={Footprints} label="Velocidad" value={speed} />
          <Stat
            icon={Medal}
            label="Bono"
            value={formatModifier(character.derived.proficiencyBonus)}
          />
          <Stat
            icon={Eye}
            label="Perc. pasiva"
            value={String(character.derived.passivePerception)}
          />
        </div>
      </div>

      {/* Chips de característica */}
      <div className="my-5 grid grid-cols-3 gap-2 sm:grid-cols-6 sm:gap-3">
        {ABILITY_KEYS.map((key) => (
          <div key={key} className="panel py-3 text-center" title={ABILITY_FULL_LABELS[key]}>
            <div className="text-xs font-semibold tracking-wider text-ink-muted">
              {ABILITY_LABELS[key]}
            </div>
            <div className="text-2xl font-semibold text-accent">
              {formatModifier(character.derived.abilityModifiers[key])}
            </div>
            <div className="text-sm font-medium">{abilities[key]?.value ?? "—"}</div>
          </div>
        ))}
      </div>

      <div className="sheet-tools">
        <div role="tablist" aria-label="Secciones de la ficha">
          {TABS.map((t, i) => (
            <button
              type="button"
              key={t}
              role="tab"
              id={`tab-${t}`}
              aria-selected={tab === t && !query.trim()}
              aria-controls="sheet-content"
              tabIndex={tab === t ? 0 : -1}
              onClick={() => {
                setTab(t);
                setQuery("");
              }}
              onKeyDown={(event) => {
                if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
                const next =
                  TABS[(i + (event.key === "ArrowRight" ? 1 : -1) + TABS.length) % TABS.length]!;
                setTab(next);
                setQuery("");
                document.getElementById(`tab-${next}`)?.focus();
              }}
            >
              {t}
            </button>
          ))}
        </div>
        <div className="relative">
          <Icon
            icon={Search}
            size={16}
            className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-muted"
          />
          <TextField
            type="search"
            label="Buscar en la ficha"
            hideLabel
            wrapperClassName=""
            className="py-2 pl-9 text-sm"
            placeholder="Buscar en la ficha"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      </div>
      <div
        role="tabpanel"
        id="sheet-content"
        aria-labelledby={query.trim() ? undefined : `tab-${tab}`}
        aria-label={query.trim() ? "Resultados de búsqueda" : undefined}
      >
        {query.trim() ? (
          <SearchResultsTab
            items={character.items}
            query={query}
            actionsByItem={actionsByItem}
            onRoll={handleRoll}
            canRoll={canRoll}
            onSaveOverride={handleSaveOverride}
            onClearOverride={handleClearOverride}
          />
        ) : (
          <>
            {tab === "Resumen" && (
              <DetailsTab
                character={character}
                system={system}
                onRoll={handleRoll}
                canRoll={canRoll}
              />
            )}
            {tab === "Habilidades" && <SkillsTab character={character} />}
            {tab === "Inventario" && (
              <InventoryTab
                items={character.items}
                actionsByItem={actionsByItem}
                onRoll={handleRoll}
                canRoll={canRoll}
                onSaveOverride={handleSaveOverride}
                onClearOverride={handleClearOverride}
              />
            )}
            {tab === "Rasgos" && (
              <FeaturesTab
                items={character.items}
                actionsByItem={actionsByItem}
                onRoll={handleRoll}
                canRoll={canRoll}
                onSaveOverride={handleSaveOverride}
                onClearOverride={handleClearOverride}
              />
            )}
            {tab === "Conjuros" && (
              <SpellbookTab
                characterId={character.id}
                spellSlots={character.spellSlots}
                items={character.items}
                actionsByItem={actionsByItem}
                onRoll={handleRoll}
                canRoll={canRoll}
                onSaveOverride={handleSaveOverride}
                onClearOverride={handleClearOverride}
              />
            )}
            {tab === "Biografía" && <BiographyTab details={details} />}
          </>
        )}
      </div>
    </div>
  );
}

function Stat({ label, value, icon }: { label: string; value: string; icon: IconNode }) {
  return (
    <div>
      <div className="stat-label">
        <Icon icon={icon} size={15} />
        {label}
      </div>
      <div className="text-lg font-semibold">{value}</div>
    </div>
  );
}

/** PG editables in situ: click para registrar daño/curación como un nuevo valor absoluto. */
function HpStat({
  characterId,
  current,
  max,
}: {
  characterId: string;
  current: number;
  max: number;
}) {
  const [editing, setEditing] = useState(false);
  const toast = useToast();
  const updateHp = useUpdateHp(characterId);
  const resetHp = useResetHp(characterId);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<UpdateHpInput>({
    resolver: zodResolver(updateHpSchema),
    defaultValues: { currentHp: current },
  });

  function startEditing() {
    reset({ currentHp: current });
    setEditing(true);
  }

  function onSubmit(values: UpdateHpInput) {
    updateHp.mutate(values, {
      onSuccess: () => {
        toast.success("PG actualizados.");
        setEditing(false);
      },
      onError: (err) => toast.error(toErrorMessage(err, "No se pudieron actualizar los PG.")),
    });
  }

  if (editing) {
    return (
      <form
        onSubmit={handleSubmit(onSubmit)}
        noValidate
        className="flex flex-col items-center gap-1"
      >
        <div className="stat-label">
          <Icon icon={Heart} size={15} className="text-danger" />
          PG
        </div>
        <div className="flex items-center gap-1">
          <input
            type="number"
            min={0}
            autoFocus
            aria-label="Puntos de golpe actuales"
            aria-invalid={!!errors.currentHp}
            className="w-14 rounded-sm border border-rule-strong bg-canvas px-1 py-0.5 text-center text-sm text-ink outline-none focus:border-accent"
            {...register("currentHp", { valueAsNumber: true })}
          />
          <span className="text-sm text-ink-muted">/{max}</span>
        </div>
        {errors.currentHp && <p className="text-xs text-danger">{errors.currentHp.message}</p>}
        <div className="flex gap-1.5">
          <Button
            type="submit"
            variant="secondary"
            isLoading={updateHp.isPending}
            loadingText="..."
            className="!p-1.5"
            aria-label="Guardar PG"
          >
            <Icon icon={Check} size={15} />
          </Button>
          <Button
            type="button"
            variant="ghost"
            onClick={() => setEditing(false)}
            className="!p-1.5"
            aria-label="Cancelar edición"
          >
            <Icon icon={X} size={15} />
          </Button>
        </div>
      </form>
    );
  }

  function handleReset() {
    resetHp.mutate(undefined, {
      onSuccess: () => toast.success("PG restablecidos al máximo."),
      onError: (err) => toast.error(toErrorMessage(err, "No se pudieron restablecer los PG.")),
    });
  }

  return (
    <div className="flex flex-col items-center gap-0.5">
      <button
        type="button"
        onClick={startEditing}
        title="Editar PG actuales"
        className="w-full rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        <div className="stat-label">
          <Icon icon={Heart} size={15} className="text-danger" />
          PG
        </div>
        <div className="inline-flex items-center gap-1.5 text-lg font-semibold">
          {current}/{max} <Icon icon={Pencil} size={13} className="text-accent" />
        </div>
      </button>
      {current < max && (
        <Button
          variant="secondary"
          onClick={handleReset}
          isLoading={resetHp.isPending}
          loadingText="..."
          title="Restablecer PG al máximo (descanso)"
          className="!text-xs !py-1 !px-1.5"
        >
          Descansar
        </Button>
      )}
    </div>
  );
}

function DetailsTab({
  character,
  system,
  onRoll,
  canRoll,
}: {
  character: CharacterFull;
  system: Record<string, any>;
  onRoll: (label: string, formula: string) => void;
  canRoll: boolean;
}) {
  const traits = system.traits ?? {};
  const senses = system.attributes?.senses?.ranges ?? {};
  const languages = [...(traits.languages?.value ?? []), traits.languages?.custom].filter(Boolean);

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="panel p-4 sm:p-5">
        <h2 className="mb-3 font-display text-lg font-medium">Tiradas de salvación</h2>
        {!canRoll && (
          <p className="mb-3 text-sm text-ink-muted">
            Las tiradas se activan cuando el máster inicia la partida en el chat.
          </p>
        )}
        <ul className="space-y-1 text-sm">
          {ABILITY_KEYS.map((key) => {
            const mod = character.derived.savingThrows[key];
            return (
              <li key={key} className="flex items-center justify-between text-ink">
                <span>{ABILITY_FULL_LABELS[key]}</span>
                <div className="flex items-center gap-2">
                  <span className="text-accent" style={{ fontVariantNumeric: "tabular-nums" }}>
                    {formatModifier(mod)}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onRoll(
                        `Salvación de ${ABILITY_FULL_LABELS[key]}`,
                        `1d20${mod >= 0 ? "+" : ""}${mod}`,
                      )
                    }
                    disabled={!canRoll}
                    title={
                      canRoll
                        ? `Tirar salvación de ${ABILITY_FULL_LABELS[key]}`
                        : "Las tiradas se activan al iniciar la partida en el chat"
                    }
                    aria-label={`Tirar salvación de ${ABILITY_FULL_LABELS[key]}`}
                    className="rounded-sm border border-rule-strong p-1.5 text-xs text-ink-muted hover:border-rule-strong hover:bg-layer hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:border-rule-strong disabled:hover:text-ink-muted"
                  >
                    <Icon icon={Dices} size={17} />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
      <div className="panel p-4 sm:p-5">
        <h2 className="mb-3 font-display text-lg font-medium">General</h2>
        <dl className="space-y-3 text-sm text-ink">
          <Row label="Trasfondo" value={character.background ?? "—"} />
          <Row label="Alineamiento" value={character.alignment ?? "—"} />
          <Row label="Tamaño" value={traits.size ?? "—"} />
          <Row label="Idiomas" value={languages.length ? languages.join(", ") : "—"} />
          <Row
            label="Sentidos"
            value={
              Object.entries(senses)
                .filter(([, v]) => v)
                .map(([k, v]) => `${k} ${v}`)
                .join(", ") || "—"
            }
          />
        </dl>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-ink-muted">{label}</dt>
      <dd className="text-right">{value}</dd>
    </div>
  );
}

function SkillsTab({ character }: { character: CharacterFull }) {
  const entries = Object.entries(character.derived.skills);
  return (
    <div className="overflow-x-auto rounded-sm border border-rule bg-surface">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-rule text-left text-ink-muted">
            <th className="px-3 py-3 font-medium">Habilidad</th>
            <th className="px-3 py-3 font-medium">Car.</th>
            <th className="px-3 py-3 font-medium">Bono</th>
            <th className="px-3 py-3 font-medium">Pasiva</th>
          </tr>
        </thead>
        <tbody>
          {entries.map(([code, skill]) => (
            <tr key={code} className="border-b border-rule/60 last:border-0">
              <td className="px-3 py-2.5 text-ink">{SKILL_LABELS[code] ?? code}</td>
              <td className="px-3 py-2.5 text-ink-muted">{ABILITY_LABELS[skill.ability]}</td>
              <td
                className="px-3 py-2.5 text-accent"
                style={{ fontVariantNumeric: "tabular-nums" }}
              >
                {formatModifier(skill.bonus)}
              </td>
              <td className="px-3 py-2.5 text-ink" style={{ fontVariantNumeric: "tabular-nums" }}>
                {skill.passive}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

interface RollTabProps {
  actionsByItem: Map<string, RollableAction[]>;
  onRoll: (label: string, formula: string) => void;
  canRoll: boolean;
  onSaveOverride: (key: string, formula: string) => void;
  onClearOverride: (key: string) => void;
}

function InventoryTab({
  items,
  actionsByItem,
  onRoll,
  canRoll,
  onSaveOverride,
  onClearOverride,
}: { items: unknown } & RollTabProps) {
  const inventory = itemsOfType(items, ["weapon", "equipment", "consumable", "container", "loot"]);
  const [openItem, setOpenItem] = useState<{ title: string; html: string } | null>(null);
  if (inventory.length === 0) {
    return <p className="text-ink-muted">Sin objetos.</p>;
  }
  return (
    <>
      <ul className="space-y-2">
        {inventory.map((item) => {
          const description = item.system?.description?.value;
          return (
            <li
              key={item._id}
              onClick={
                description
                  ? () =>
                      setOpenItem({
                        title: item.name ?? "Sin nombre",
                        html: sanitizeHtml(description),
                      })
                  : undefined
              }
              className={`panel p-4 sm:p-5 ${
                description ? "cursor-pointer transition-colors hover:bg-layer/40" : ""
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-semibold text-ink">{item.name}</span>
                {item.system?.quantity != null && (
                  <span className="text-sm text-ink-muted">x{item.system.quantity}</span>
                )}
              </div>
              <RollButtons
                actions={actionsByItem.get(item._id ?? "")}
                onRoll={onRoll}
                canRoll={canRoll}
                onSaveOverride={onSaveOverride}
                onClearOverride={onClearOverride}
              />
            </li>
          );
        })}
      </ul>
      {openItem && (
        <ItemDetailModal
          title={openItem.title}
          descriptionHtml={openItem.html}
          onClose={() => setOpenItem(null)}
        />
      )}
    </>
  );
}

function FeaturesTab({
  items,
  actionsByItem,
  onRoll,
  canRoll,
  onSaveOverride,
  onClearOverride,
}: { items: unknown } & RollTabProps) {
  const features = itemsOfType(items, ["feat", "class", "subclass", "race", "background"]);
  const [openItem, setOpenItem] = useState<{ title: string; html: string } | null>(null);
  if (features.length === 0) {
    return <p className="text-ink-muted">Sin rasgos.</p>;
  }
  return (
    <>
      <ul className="space-y-2">
        {features.map((item) => {
          const description = item.system?.description?.value;
          return (
            <li
              key={item._id}
              onClick={
                description
                  ? () =>
                      setOpenItem({
                        title: item.name ?? "Sin nombre",
                        html: sanitizeHtml(description),
                      })
                  : undefined
              }
              className={`panel p-4 sm:p-5 ${
                description ? "cursor-pointer transition-colors hover:bg-layer/40" : ""
              }`}
            >
              <div className="font-semibold text-ink">{item.name}</div>
              <RollButtons
                actions={actionsByItem.get(item._id ?? "")}
                onRoll={onRoll}
                canRoll={canRoll}
                onSaveOverride={onSaveOverride}
                onClearOverride={onClearOverride}
              />
            </li>
          );
        })}
      </ul>
      {openItem && (
        <ItemDetailModal
          title={openItem.title}
          descriptionHtml={openItem.html}
          onClose={() => setOpenItem(null)}
        />
      )}
    </>
  );
}

/** Botones de "Atacar"/"Daño" para las activities tirables de un item (ver rollableActions.ts). */
function RollButtons({
  actions,
  onRoll,
  canRoll,
  onSaveOverride,
  onClearOverride,
}: {
  actions: RollableAction[] | undefined;
  onRoll: (label: string, formula: string) => void;
  canRoll: boolean;
  onSaveOverride: (key: string, formula: string) => void;
  onClearOverride: (key: string) => void;
}) {
  if (!actions || actions.length === 0) return null;
  const rollTitleSuffix = canRoll ? "" : " (inicia una sesión de chat para poder tirar)";
  return (
    <div className="mt-2 flex flex-wrap gap-2" onClick={(e) => e.stopPropagation()}>
      {actions.map((action) => {
        const label = action.activityName
          ? `${action.itemName} (${action.activityName})`
          : action.itemName;
        const targetSuffix = action.targetCount ? ` · Objetivos: ${action.targetCount}` : "";
        if (!action.attackFormula && !action.damageFormula) {
          // Salvación sin daño propio (Hechizar persona, Fuego feérico...):
          // no hay nada que tirar, pero la CD (ya incluida en `label`) y el
          // nº de objetivos siguen siendo información útil que antes no se
          // mostraba en ningún sitio.
          return (
            <div key={action.activityId} className="text-xs text-ink/70">
              {label}
              {targetSuffix}
            </div>
          );
        }
        return (
          <div key={action.activityId} className="flex flex-wrap items-center gap-1.5">
            <AttackRollButton
              action={action}
              label={label}
              onRoll={onRoll}
              onSaveOverride={onSaveOverride}
              onClearOverride={onClearOverride}
              renderButton={(text, onClick) => (
                <Button
                  variant="ghost"
                  onClick={onClick}
                  disabled={!canRoll}
                  title={`Tirar: ${text}${rollTitleSuffix}`}
                  className="!px-2 !py-0.5 !text-xs !normal-case !tracking-normal"
                >
                  <Icon icon={Dices} size={17} /> {text}
                </Button>
              )}
            />
            <DamageRollButton
              action={action}
              label={label}
              onRoll={onRoll}
              onSaveOverride={onSaveOverride}
              onClearOverride={onClearOverride}
              renderButton={(text, onClick) => (
                <Button
                  variant="ghost"
                  onClick={onClick}
                  disabled={!canRoll}
                  title={`Tirar: ${text}${rollTitleSuffix}`}
                  className="!px-2 !py-0.5 !text-xs !normal-case !tracking-normal"
                >
                  <Icon icon={Dices} size={17} /> {text}
                </Button>
              )}
            />
            {targetSuffix && <span className="text-xs text-ink/70">{targetSuffix}</span>}
          </div>
        );
      })}
    </div>
  );
}

function SearchResultsTab({
  items,
  query,
  actionsByItem,
  onRoll,
  canRoll,
  onSaveOverride,
  onClearOverride,
}: { items: unknown; query: string } & RollTabProps) {
  const normalizedQuery = normalizeSearch(query.trim());
  const matches = itemsOfType(items, SEARCHABLE_TYPES).filter((item) =>
    normalizeSearch(item.name ?? "").includes(normalizedQuery),
  );
  const [openItem, setOpenItem] = useState<{ title: string; html: string } | null>(null);

  if (matches.length === 0) {
    return <p className="text-ink-muted">Sin resultados para «{query.trim()}».</p>;
  }

  return (
    <>
      <ul className="space-y-2">
        {matches.map((item) => {
          const description = item.system?.description?.value;
          const spellLevel = item.type === "spell" ? Number(item.system?.level) || 0 : null;
          const categoryLabel =
            item.type === "spell"
              ? spellLevel === 0
                ? "Truco"
                : `Conjuro nivel ${spellLevel}`
              : (SEARCH_CATEGORY_LABELS[item.type ?? ""] ?? item.type);
          return (
            <li
              key={item._id}
              onClick={
                description
                  ? () =>
                      setOpenItem({
                        title: item.name ?? "Sin nombre",
                        html: sanitizeHtml(description),
                      })
                  : undefined
              }
              className={`panel p-4 sm:p-5 ${
                description ? "cursor-pointer transition-colors hover:bg-layer/40" : ""
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-ink">{item.name}</span>
                <span className="shrink-0 text-xs uppercase tracking-wide text-ink-muted">
                  {categoryLabel}
                </span>
              </div>
              <RollButtons
                actions={actionsByItem.get(item._id ?? "")}
                onRoll={onRoll}
                canRoll={canRoll}
                onSaveOverride={onSaveOverride}
                onClearOverride={onClearOverride}
              />
            </li>
          );
        })}
      </ul>
      {openItem && (
        <ItemDetailModal
          title={openItem.title}
          descriptionHtml={openItem.html}
          onClose={() => setOpenItem(null)}
        />
      )}
    </>
  );
}

function SpellbookTab({
  characterId,
  spellSlots,
  items,
  actionsByItem,
  onRoll,
  canRoll,
  onSaveOverride,
  onClearOverride,
}: {
  characterId: string;
  spellSlots: SpellSlots;
  items: unknown;
} & RollTabProps) {
  const spells = itemsOfType(items, ["spell"]);

  const byLevel = new Map<number, typeof spells>();
  for (const spell of spells) {
    const level = Number(spell.system?.level) || 0;
    byLevel.set(level, [...(byLevel.get(level) ?? []), spell]);
  }
  const levels = [...byLevel.keys()].sort((a, b) => a - b);
  const [openItem, setOpenItem] = useState<{ title: string; html: string } | null>(null);

  return (
    <div className="space-y-4">
      <SpellSlotsPanel characterId={characterId} spellSlots={spellSlots} />

      {spells.length === 0 && <p className="text-ink-muted">Sin conjuros.</p>}

      {levels.map((level) => (
        <div key={level}>
          <h3 className="mb-3 font-display text-lg font-medium">
            {level === 0 ? "Trucos" : `Nivel ${level}`}
          </h3>
          <ul className="space-y-2">
            {byLevel.get(level)!.map((spell) => {
              const description = spell.system?.description?.value;
              return (
                <li
                  key={spell._id}
                  onClick={
                    description
                      ? () =>
                          setOpenItem({
                            title: spell.name ?? "Sin nombre",
                            html: sanitizeHtml(description),
                          })
                      : undefined
                  }
                  className={`panel p-4 sm:p-5 ${
                    description ? "cursor-pointer transition-colors hover:bg-layer/40" : ""
                  }`}
                >
                  <div className="font-semibold text-ink">{spell.name}</div>
                  <RollButtons
                    actions={actionsByItem.get(spell._id ?? "")}
                    onRoll={onRoll}
                    canRoll={canRoll}
                    onSaveOverride={onSaveOverride}
                    onClearOverride={onClearOverride}
                  />
                </li>
              );
            })}
          </ul>
        </div>
      ))}

      {openItem && (
        <ItemDetailModal
          title={openItem.title}
          descriptionHtml={openItem.html}
          onClose={() => setOpenItem(null)}
        />
      )}
    </div>
  );
}

/**
 * Huecos de conjuro nivel 1-7: el .md de Foundry no trae de forma fiable el
 * máximo real, así que tanto usados como máximo se editan a mano aquí, igual
 * que los PG. Botones +/- en vez de un input de texto: cada click guarda al
 * momento (un input con guardado en onBlur se pierde si el usuario usa las
 * flechitas nativas del número o navega antes de que el campo pierda el foco).
 */
function SpellSlotsPanel({
  characterId,
  spellSlots,
}: {
  characterId: string;
  spellSlots: SpellSlots;
}) {
  const updateSlot = useUpdateSpellSlot(characterId);
  const toast = useToast();

  function adjust(level: SpellSlotLevel, field: "used" | "max", current: number, delta: number) {
    const value = Math.max(0, current + delta);
    if (value === current) return;
    updateSlot.mutate(
      { level, [field]: value },
      {
        onError: (err) =>
          toast.error(toErrorMessage(err, "No se pudo actualizar el hueco de conjuro.")),
      },
    );
  }

  return (
    <div>
      <h3 className="mb-3 font-display text-lg font-medium">Huecos de conjuro</h3>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(7rem,1fr))] gap-2">
        {SPELL_SLOT_LEVELS.map((level) => {
          const slot = spellSlots[level];
          return (
            <div key={level} className="rounded-sm border border-rule bg-surface p-2 text-center">
              <div className="font-display text-xs tracking-wide text-ink-muted">Nivel {level}</div>
              <div className="mt-1 space-y-1">
                <SpellSlotStepper
                  label="Disponibles"
                  value={slot.used}
                  onDecrement={() => adjust(level, "used", slot.used, -1)}
                  onIncrement={() => adjust(level, "used", slot.used, 1)}
                  ariaLabel={`disponibles nivel ${level}`}
                />
                <SpellSlotStepper
                  label="Máx"
                  value={slot.max}
                  onDecrement={() => adjust(level, "max", slot.max, -1)}
                  onIncrement={() => adjust(level, "max", slot.max, 1)}
                  ariaLabel={`máximo nivel ${level}`}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function SpellSlotStepper({
  label,
  value,
  onDecrement,
  onIncrement,
  ariaLabel,
}: {
  label: string;
  value: number;
  onDecrement: () => void;
  onIncrement: () => void;
  ariaLabel: string;
}) {
  return (
    <div className="flex flex-col items-center gap-0.5">
      <span className="text-[10px] uppercase tracking-wide text-ink-muted">{label}</span>
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={onDecrement}
          disabled={value <= 0}
          aria-label={`Restar ${ariaLabel}`}
          className="flex h-7 w-7 items-center justify-center rounded-sm border border-rule-strong text-ink-muted hover:border-rule-strong hover:bg-layer hover:text-ink disabled:opacity-30"
        >
          <MorphIcon icon={Minus} size={12} />
        </button>
        <span
          className="w-4 text-center text-sm text-ink"
          style={{ fontVariantNumeric: "tabular-nums" }}
        >
          {value}
        </span>
        <button
          type="button"
          onClick={onIncrement}
          aria-label={`Sumar ${ariaLabel}`}
          className="flex h-7 w-7 items-center justify-center rounded-sm border border-rule-strong text-ink-muted hover:border-rule-strong hover:bg-layer hover:text-ink"
        >
          <MorphIcon icon={Plus} size={12} />
        </button>
      </div>
    </div>
  );
}

function BiographyTab({ details }: { details: Record<string, any> }) {
  const bio = details.biography?.value;
  return (
    <div className="panel p-4 sm:p-5">
      {bio ? (
        <div className="prose-sm" dangerouslySetInnerHTML={{ __html: sanitizeHtml(bio) }} />
      ) : (
        <p className="text-ink-muted">Sin biografía.</p>
      )}
    </div>
  );
}
