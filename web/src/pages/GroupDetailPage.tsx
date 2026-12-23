import {
  Check,
  Copy,
  Crown,
  Dices,
  EllipsisVertical,
  Moon,
  Shield,
  Trash2,
  Upload,
  UserRoundPlus,
  UsersRound,
} from "lucide";
import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  importCharacterMdSchema,
  importCharacterSchema,
  type GroupMemberSummary,
  type ImportCharacterInput,
  type ImportCharacterMdInput,
} from "@dnd-manager/shared";
import { useAuth } from "../context/AuthContext";
import {
  useGroupDetail,
  useRegenerateInviteCode,
  useRemoveMember,
  useSetDiceTheme,
  useSetMemberMusicPermission,
  useSetMemberRole,
} from "../features/groups/hooks";
import {
  useDeleteCharacter,
  useImportCharacter,
  useImportCharacterMd,
  useResetGroupHp,
} from "../features/characters/hooks";
import { useCloseOnOutsideClick } from "../lib/useCloseOnOutsideClick";
import { PortraitCircle } from "../components/character/PortraitCircle";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { SelectField } from "../components/ui/SelectField";
import { FileDropUpload } from "../components/ui/FileDropUpload";
import { EmptyState } from "../components/ui/EmptyState";
import { Icon } from "../components/ui/Icon";
import { groupCover } from "../features/groups/groupCover";
import { ConfirmPanel } from "../components/ui/ConfirmPanel";
import { SkeletonPage } from "../components/ui/Skeleton";
import { toErrorMessage, useToast } from "../components/ui/Toast";

// Igual que en DiceOverlay.tsx: color de partida si el Master no ha elegido otro.
const DEFAULT_DICE_COLOR = "#6B1620";

export function GroupDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const toast = useToast();
  const { data: group, isLoading, isError } = useGroupDetail(id!);
  const regenerate = useRegenerateInviteCode(id!);
  const removeMember = useRemoveMember(id!);
  const setMemberMusicPermission = useSetMemberMusicPermission(id!);
  const setMemberRole = useSetMemberRole(id!);
  const setDiceTheme = useSetDiceTheme(id!);
  const resetGroupHp = useResetGroupHp(id!);
  const [copied, setCopied] = useState(false);
  const [diceColor, setDiceColor] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmingMemberId, setConfirmingMemberId] = useState<string | null>(null);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [confirmingGroupRest, setConfirmingGroupRest] = useState(false);

  const [settings, setSettings] = useState<"invite" | "dice" | null>(null);
  const [confirmingCode, setConfirmingCode] = useState(false);

  // Con datos en caché, un refresco fallido no debe tapar la página ni sus formularios.
  if (isError && !group)
    return (
      <div className="page">
        <EmptyState
          title="No se ha podido abrir este grupo."
          action={
            <Link className="text-link" to="/groups">
              Volver a mis grupos
            </Link>
          }
        />
      </div>
    );
  if (isLoading || !group) {
    return (
      <div className="page">
        <SkeletonPage rows={4} />
      </div>
    );
  }

  const isMaster = group.role === "MASTER";
  const effectiveDiceColor = diceColor ?? group.diceThemeColor ?? DEFAULT_DICE_COLOR;

  async function handleCopy() {
    if (!group) return;
    try {
      await navigator.clipboard.writeText(group.inviteCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      toast.error("No se pudo copiar. Selecciona el código para copiarlo manualmente.");
    }
  }

  function handleRegenerate() {
    regenerate.mutate(undefined, {
      onSuccess: () => {
        setConfirmingCode(false);
        toast.success("Código de invitación regenerado.");
      },
      onError: (err) => toast.error(toErrorMessage(err, "No se pudo regenerar el código.")),
    });
  }

  function handleRemoveMember(userId: string, isSelf: boolean) {
    removeMember.mutate(userId, {
      onSuccess: () => {
        toast.success(isSelf ? "Has salido del grupo." : "Miembro expulsado del grupo.");
        setConfirmingMemberId(null);
        if (isSelf) navigate("/groups", { replace: true });
      },
      onError: (err) =>
        toast.error(
          toErrorMessage(
            err,
            isSelf ? "No se pudo salir del grupo." : "No se pudo expulsar al miembro.",
          ),
        ),
    });
  }

  function handleToggleMusicPermission(userId: string, canEditMusic: boolean) {
    setMemberMusicPermission.mutate(
      { userId, input: { canEditMusic } },
      {
        onError: (err) =>
          toast.error(toErrorMessage(err, "No se pudo cambiar el permiso de música.")),
      },
    );
  }

  function handleToggleMasterRole(userId: string, grant: boolean) {
    setMemberRole.mutate(
      { userId, input: { role: grant ? "MASTER" : "PLAYER" } },
      {
        onError: (err) =>
          toast.error(toErrorMessage(err, "No se pudieron cambiar los permisos de máster.")),
      },
    );
  }

  function handleResetGroupHp() {
    resetGroupHp.mutate(undefined, {
      onSuccess: ({ count }) => {
        toast.success(`PG restablecidos al máximo (${count} personaje${count === 1 ? "" : "s"}).`);
        setConfirmingGroupRest(false);
      },
      onError: (err) => toast.error(toErrorMessage(err, "No se pudo hacer el descanso de grupo.")),
    });
  }

  function handleSaveDiceColor() {
    setDiceTheme.mutate(
      { diceThemeColor: effectiveDiceColor },
      {
        onSuccess: () => toast.success("Color de los dados actualizado."),
        onError: (err) => toast.error(toErrorMessage(err, "No se pudo guardar el color.")),
      },
    );
  }

  return (
    <div className="page">
      <div className="landscape campaign-hero">
        <img src={groupCover(group.id)} alt="" />
        <p className="eyebrow">{isMaster ? "Máster" : "Jugador"}</p>
        <h1>{group.name}</h1>
        <div className="flex flex-wrap items-center justify-between gap-5">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-ivory">
            <span className="flex min-w-0 items-center gap-2">
              <Icon icon={Crown} size={17} className="text-gold-bright" />
              <span className="truncate">{group.master.username}</span>
            </span>
            <span className="flex items-center gap-2">
              <Icon icon={UsersRound} size={17} className="text-gold-bright" />
              {group.members.length} {group.members.length === 1 ? "miembro" : "miembros"}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {isMaster && (
              <Button
                variant="secondary"
                aria-expanded={settings === "dice"}
                onClick={() => setSettings(settings === "dice" ? null : "dice")}
              >
                <Icon icon={Dices} size={17} /> Dados 3D
              </Button>
            )}
            <Button
              variant="secondary"
              aria-expanded={settings === "invite"}
              onClick={() => {
                setConfirmingCode(false);
                setSettings(settings === "invite" ? null : "invite");
              }}
            >
              <Icon icon={UserRoundPlus} size={17} />
              Invitar
            </Button>
          </div>
        </div>
      </div>
      {settings === "invite" && (
        <Card className="mb-6">
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-sm text-ink-muted">Código de invitación</span>
            <code className="select-all rounded-sm bg-canvas px-3 py-1.5 font-mono tracking-widest text-accent">
              {group.inviteCode}
            </code>
            <Button variant="ghost" onClick={handleCopy}>
              <Icon icon={copied ? Check : Copy} size={16} />
              {copied ? "Copiado" : "Copiar"}
            </Button>
            {isMaster && (
              <Button
                variant="ghost"
                onClick={() => setConfirmingCode(!confirmingCode)}
                className="sm:ml-auto"
              >
                Regenerar código
              </Button>
            )}
          </div>
          {isMaster && confirmingCode && (
            <ConfirmPanel
              message="El código actual dejará de funcionar. ¿Quieres generar uno nuevo?"
              confirmLabel="Regenerar código"
              onConfirm={handleRegenerate}
              onCancel={() => setConfirmingCode(false)}
              isLoading={regenerate.isPending}
            />
          )}
        </Card>
      )}
      {isMaster && settings === "dice" && (
        <Card className="mb-6 flex flex-wrap items-center gap-3">
          <span className="text-sm text-ink-muted">Color de los dados 3D</span>
          <input
            type="color"
            value={effectiveDiceColor}
            onChange={(e) => setDiceColor(e.target.value)}
            aria-label="Color de los dados 3D"
            className="h-9 w-14 cursor-pointer rounded-sm border border-rule-strong bg-canvas p-1"
          />
          <Button
            variant="ghost"
            onClick={handleSaveDiceColor}
            isLoading={setDiceTheme.isPending}
            loadingText="Guardando..."
            disabled={effectiveDiceColor === (group.diceThemeColor ?? DEFAULT_DICE_COLOR)}
          >
            Guardar
          </Button>
        </Card>
      )}

      <div className="roster-columns">
        <section>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="section-title">
              Personajes <span className="section-count">{group.characters.length}</span>
            </h2>
            {isMaster && (
              <div className="flex flex-wrap gap-2">
                {group.characters.length > 0 && (
                  <Button variant="ghost" onClick={() => setConfirmingGroupRest((v) => !v)}>
                    <Icon icon={Moon} size={16} /> Descanso
                  </Button>
                )}
                <Button
                  variant={importing ? "ghost" : "primary"}
                  onClick={() => setImporting((v) => !v)}
                >
                  {!importing && <Icon icon={Upload} size={16} />}
                  {importing ? "Cancelar" : "Importar ficha"}
                </Button>
              </div>
            )}
          </div>

          {confirmingGroupRest && (
            <ConfirmPanel
              message="Vas a restablecer los PG de TODOS los personajes de este grupo a su máximo. No se puede deshacer."
              confirmLabel="Confirmar descanso de grupo"
              loadingText="Restableciendo..."
              isLoading={resetGroupHp.isPending}
              onConfirm={handleResetGroupHp}
              onCancel={() => setConfirmingGroupRest(false)}
              className="mb-4 border-t-0 pt-0"
            />
          )}

          {importing && (
            <ImportCharacterForm
              groupId={group.id}
              members={group.members}
              onDone={() => setImporting(false)}
            />
          )}

          {group.characters.length === 0 ? (
            <EmptyState
              icon={Shield}
              title="Aún no hay personajes"
              description={
                isMaster
                  ? "Importa una ficha de Foundry en formato .md y asígnasela a un miembro."
                  : "El máster puede importar las fichas del grupo desde Foundry."
              }
            />
          ) : (
            <ul className="space-y-3">
              {group.characters.map((c) => {
                const isLimited = !isMaster && c.ownerId !== user?.id;
                return (
                  <li key={c.id} className="panel p-4">
                    <div className="flex items-center gap-2">
                      <Link
                        to={`/characters/${c.id}`}
                        state={isLimited ? { backgroundLocation: location } : undefined}
                        className="flex min-w-0 flex-1 items-center gap-3.5 hover:text-accent"
                      >
                        <PortraitCircle url={c.portraitUrl} name={c.name} size={52} />
                        <div className="min-w-0">
                          <h3 className="font-display text-lg font-semibold leading-snug">
                            {c.name}
                          </h3>
                          {!isLimited && (
                            <p className="mt-1 text-sm text-ink-muted [overflow-wrap:anywhere]">
                              {c.classes?.length
                                ? c.classes.map((cl) => `${cl.name} ${cl.level}`).join(" / ")
                                : `${c.className ?? "Sin clase"} · Nivel ${c.level ?? "—"}`}
                              {c.ownerUsername ? ` · ${c.ownerUsername}` : ""}
                            </p>
                          )}
                        </div>
                      </Link>
                      {isMaster && (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            className="icon-btn"
                            title="Actualizar ficha .md"
                            aria-label={`Actualizar ficha de ${c.name}`}
                            aria-expanded={updatingId === c.id}
                            onClick={() => {
                              setDeletingId(null);
                              setUpdatingId(updatingId === c.id ? null : c.id);
                            }}
                          >
                            <Icon icon={Upload} size={17} />
                          </button>
                          <button
                            type="button"
                            title="Borrar personaje"
                            className="icon-btn hover:text-danger"
                            aria-label={`Borrar a ${c.name}`}
                            aria-expanded={deletingId === c.id}
                            onClick={() => {
                              setUpdatingId(null);
                              setDeletingId(deletingId === c.id ? null : c.id);
                            }}
                          >
                            <Icon icon={Trash2} size={17} />
                          </button>
                        </div>
                      )}
                    </div>
                    {updatingId === c.id && (
                      <UpdateCharacterMdForm
                        characterId={c.id}
                        groupId={group.id}
                        onDone={() => setUpdatingId(null)}
                      />
                    )}
                    {deletingId === c.id && (
                      <DeleteCharacterConfirm
                        characterId={c.id}
                        characterName={c.name}
                        groupId={group.id}
                        onDone={() => setDeletingId(null)}
                      />
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
        <section>
          <h2 className="section-title mb-4">
            Miembros <span className="section-count">{group.members.length}</span>
          </h2>
          <ul className="panel divide-y divide-rule">
            {group.members.map((m) => {
              const isSelf = m.userId === user?.id;
              // El dueño original del grupo (group.master.id) nunca tiene menú:
              // ni se le puede quitar el rol ni expulsarlo. Un miembro promovido a
              // Master (mismo rol, pero no el dueño original) sigue teniendo menú,
              // para poder revocarle el permiso más tarde con el mismo checkbox.
              const hasMenu = m.userId !== group.master.id && (isMaster || isSelf);
              return (
                <li key={m.userId} className="px-4 py-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex min-w-0 flex-1 items-center gap-2.5">
                      <PortraitCircle name={m.username} url={m.avatarUrl} size={34} />
                      <span className="truncate text-sm font-medium" title={m.username}>
                        {m.username}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1">
                      <span
                        className={`whitespace-nowrap text-xs font-medium ${m.role === "MASTER" ? "text-accent" : "text-ink-muted"}`}
                      >
                        {m.role === "MASTER" ? "Máster" : "Jugador"}
                      </span>
                      {hasMenu && (
                        <MemberMenu
                          member={m}
                          isMaster={isMaster}
                          isSelf={isSelf}
                          isOpen={openMenuId === m.userId}
                          onOpenChange={(open) => setOpenMenuId(open ? m.userId : null)}
                          onToggleMusic={(canEditMusic) =>
                            handleToggleMusicPermission(m.userId, canEditMusic)
                          }
                          onToggleMasterRole={(grant) => handleToggleMasterRole(m.userId, grant)}
                          onRemove={() => {
                            setOpenMenuId(null);
                            setConfirmingMemberId(m.userId);
                          }}
                        />
                      )}
                    </div>
                  </div>
                  {confirmingMemberId === m.userId && (
                    <ConfirmPanel
                      message={
                        isSelf
                          ? "Vas a salir de este grupo. Tendrás que volver a unirte con el código de invitación si quieres volver."
                          : `Vas a expulsar a ${m.username} del grupo. Podrá volver a unirse con el código de invitación.`
                      }
                      confirmLabel={isSelf ? "Confirmar salida" : "Confirmar expulsión"}
                      loadingText={isSelf ? "Saliendo..." : "Expulsando..."}
                      isLoading={removeMember.isPending}
                      onConfirm={() => handleRemoveMember(m.userId, isSelf)}
                      onCancel={() => setConfirmingMemberId(null)}
                    />
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </div>
  );
}

// Antes de cerrar por "ratón fuera", da este margen para cruzar el hueco
// entre el botón "⋮" y el desplegable sin que se cierre a medio camino.
const HOVER_CLOSE_DELAY_MS = 250;

/**
 * Menú de "más opciones" por miembro: en escritorio se abre al pasar el
 * ratón por encima y se mantiene abierto con un pequeño margen (ver
 * HOVER_CLOSE_DELAY_MS) para poder cruzar el hueco hasta un ítem sin que se
 * cierre solo. En móvil/touch (sin hover persistente) se abre con un tap y
 * se cierra al pulsar fuera o con Escape (`useCloseOnOutsideClick`).
 */
function MemberMenu({
  member,
  isMaster,
  isSelf,
  isOpen,
  onOpenChange,
  onToggleMusic,
  onToggleMasterRole,
  onRemove,
}: {
  member: GroupMemberSummary;
  isMaster: boolean;
  isSelf: boolean;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  onToggleMusic: (canEditMusic: boolean) => void;
  onToggleMasterRole: (grant: boolean) => void;
  onRemove: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const closeTimeoutRef = useRef<number | null>(null);
  const [hovering, setHovering] = useState(false);
  useCloseOnOutsideClick(ref, () => onOpenChange(false));

  useEffect(() => {
    return () => {
      if (closeTimeoutRef.current) window.clearTimeout(closeTimeoutRef.current);
    };
  }, []);

  function handleMouseEnter() {
    if (closeTimeoutRef.current) {
      window.clearTimeout(closeTimeoutRef.current);
      closeTimeoutRef.current = null;
    }
    setHovering(true);
  }

  function handleMouseLeave() {
    closeTimeoutRef.current = window.setTimeout(() => setHovering(false), HOVER_CLOSE_DELAY_MS);
  }

  const visible = isOpen || hovering;

  return (
    <div
      ref={ref}
      className="relative"
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      <button
        type="button"
        onClick={() => onOpenChange(!isOpen)}
        aria-haspopup="menu"
        aria-expanded={visible}
        aria-label={`Más opciones para ${member.username}`}
        className="icon-btn"
      >
        <Icon icon={EllipsisVertical} size={16} />
      </button>
      <div
        role="menu"
        aria-hidden={!visible}
        inert={!visible}
        className={`absolute right-0 top-full z-40 mt-1 w-56 origin-top-right rounded-sm border border-rule bg-surface p-1 shadow-[0_4px_16px_-4px_rgba(0,0,0,0.3)] transition-[opacity,transform] duration-100 ${
          visible
            ? "pointer-events-auto scale-100 opacity-100"
            : "pointer-events-none scale-95 opacity-0"
        }`}
      >
        {isMaster && (
          <label className="flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-sm text-ink hover:bg-layer/60">
            <input
              type="checkbox"
              checked={member.canEditMusic}
              onChange={(e) => onToggleMusic(e.target.checked)}
              className="accent-accent"
            />
            Gestionar música
          </label>
        )}
        {isMaster && (
          <label className="flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-sm text-ink hover:bg-layer/60">
            <input
              type="checkbox"
              checked={member.role === "MASTER"}
              onChange={(e) => onToggleMasterRole(e.target.checked)}
              className="accent-accent"
            />
            Permisos de máster
          </label>
        )}
        {(isMaster || isSelf) && (
          <button
            type="button"
            role="menuitem"
            onClick={onRemove}
            className="block w-full rounded-sm px-2 py-1.5 text-left text-sm text-danger hover:bg-layer/60"
          >
            {isSelf ? "Salir" : "Expulsar"}
          </button>
        )}
      </div>
    </div>
  );
}

interface ImportCharacterFormProps {
  groupId: string;
  members: { userId: string; username: string; role: string }[];
  onDone: () => void;
}

function ImportCharacterForm({ groupId, members, onDone }: ImportCharacterFormProps) {
  const defaultOwner = members.find((m) => m.role === "PLAYER") ?? members[0];
  const importCharacter = useImportCharacter(groupId);
  const toast = useToast();
  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<ImportCharacterInput>({
    resolver: zodResolver(importCharacterSchema),
    defaultValues: { ownerId: defaultOwner?.userId ?? "", md: "" },
  });

  function onSubmit(values: ImportCharacterInput) {
    importCharacter.mutate(values, {
      onSuccess: () => {
        toast.success("Ficha importada.");
        onDone();
      },
      onError: (err) => toast.error(toErrorMessage(err, "No se pudo importar la ficha.")),
    });
  }

  return (
    <Card as="form" onSubmit={handleSubmit(onSubmit)} noValidate className="mb-4">
      <SelectField label="Dueño" {...register("ownerId")}>
        {members.map((p) => (
          <option key={p.userId} value={p.userId}>
            {p.username}
          </option>
        ))}
      </SelectField>

      <FileDropUpload
        label="Ficha (export .md de Foundry)"
        error={errors.md?.message}
        onFileLoaded={(text) => setValue("md", text, { shouldValidate: true })}
      />

      <Button type="submit" isLoading={importCharacter.isPending} loadingText="Importando...">
        Importar
      </Button>
    </Card>
  );
}

function DeleteCharacterConfirm({
  characterId,
  characterName,
  groupId,
  onDone,
}: {
  characterId: string;
  characterName: string;
  groupId: string;
  onDone: () => void;
}) {
  const deleteCharacter = useDeleteCharacter(characterId, groupId);
  const toast = useToast();

  function handleConfirm() {
    deleteCharacter.mutate(undefined, {
      onSuccess: () => {
        toast.success(`${characterName} borrado.`);
        onDone();
      },
      onError: (err) => toast.error(toErrorMessage(err, "No se pudo borrar el personaje.")),
    });
  }

  return (
    <ConfirmPanel
      message={`Esto borra a ${characterName} por completo, junto con su diario personal y sus imágenes. No se puede deshacer.`}
      confirmLabel="Confirmar borrado"
      loadingText="Borrando..."
      isLoading={deleteCharacter.isPending}
      onConfirm={handleConfirm}
      onCancel={onDone}
    />
  );
}

function UpdateCharacterMdForm({
  characterId,
  groupId,
  onDone,
}: {
  characterId: string;
  groupId: string;
  onDone: () => void;
}) {
  const importMd = useImportCharacterMd(characterId, groupId);
  const toast = useToast();
  const {
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<ImportCharacterMdInput>({
    resolver: zodResolver(importCharacterMdSchema),
    defaultValues: { md: "" },
  });

  function onSubmit(values: ImportCharacterMdInput) {
    importMd.mutate(values, {
      onSuccess: () => {
        toast.success("Ficha actualizada.");
        onDone();
      },
      onError: (err) => toast.error(toErrorMessage(err, "No se pudo actualizar la ficha.")),
    });
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-3 border-t border-rule pt-3">
      <FileDropUpload
        label="Nueva ficha (.md)"
        hideLabel
        error={errors.md?.message}
        onFileLoaded={(text) => setValue("md", text, { shouldValidate: true })}
      />
      <Button type="submit" isLoading={importMd.isPending} loadingText="Actualizando...">
        Actualizar
      </Button>
    </form>
  );
}
