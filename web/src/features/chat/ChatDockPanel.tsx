import { Backpack, Dices, MessageCircle, Send, ShieldCheck, Sparkles, Swords, X } from "lucide";
import { Icon } from "../../components/ui/Icon";
import { createPortal } from "react-dom";
import { useEffect, useRef, useState } from "react";
import type { ChatMessageDto, CharacterRosterEntry, GroupDetail } from "@dnd-manager/shared";
import { useAuth } from "../../context/AuthContext";
import {
  useChatMessages,
  useChatSession,
  useEndSession,
  useSendChatMessage,
  useStartSession,
} from "./hooks";
import { useMountTransition } from "../../lib/useMountTransition";
import { CharacterRollMenu, CATEGORY_LABELS, type Category } from "./CharacterRollMenu";
import { CombatPanel } from "../combat/CombatPanel";
import { PortraitCircle } from "../../components/character/PortraitCircle";
import { Button } from "../../components/ui/Button";
import { TextField } from "../../components/ui/TextField";
import { ConfirmPanel } from "../../components/ui/ConfirmPanel";
import { toErrorMessage, useToast } from "../../components/ui/Toast";

const COLLAPSED_STORAGE_KEY = "chatDock.collapsed";
const SHEET_TRANSITION_MS = 200;
// Marcas diacríticas combinantes (acentos sueltos tras normalize("NFD")).
const DIACRITICS_REGEX = /[̀-ͯ]/g;

function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function slugify(text: string): string {
  return (
    text
      .toLowerCase()
      .normalize("NFD")
      .replace(DIACRITICS_REGEX, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "") || "grupo"
  );
}

function buildChatDownloadText(
  groupName: string,
  session: { startedAt: string },
  messages: ChatMessageDto[],
): string {
  const lines = [
    `Chat — ${groupName}`,
    `Sesión iniciada: ${new Date(session.startedAt).toLocaleString()}`,
    `Exportado: ${new Date().toLocaleString()}`,
    "",
  ];
  if (messages.length === 0) {
    lines.push("(Sin mensajes)");
  }
  for (const m of messages) {
    const time = formatTime(m.createdAt);
    if (m.kind === "ROLL" && m.roll) {
      lines.push(
        `[${time}] ${m.roll.characterName ?? m.username} — ${m.roll.label}: ${m.roll.formula} = ${m.roll.total}`,
      );
    } else {
      lines.push(`[${time}] ${m.username}: ${m.text ?? ""}`);
    }
  }
  return lines.join("\n");
}

/** Descarga el chat como .txt plano — nada de librerías, un Blob y un enlace efímero basta. */
function downloadChatAsText(
  groupName: string,
  session: { startedAt: string },
  messages: ChatMessageDto[],
) {
  const text = buildChatDownloadText(groupName, session, messages);
  const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const stamp = new Date().toISOString().slice(0, 16).replace(/[-:]/g, "").replace("T", "_");
  const a = document.createElement("a");
  a.href = url;
  a.download = `chat-${slugify(groupName)}-${stamp}.txt`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function peekPreview(message: ChatMessageDto): { top: string; bottom: string } {
  if (message.kind === "ROLL" && message.roll) {
    return {
      top: `${message.roll.characterName ?? message.username} — ${message.roll.label}`,
      bottom: `${message.roll.formula} = ${message.roll.total}`,
    };
  }
  return { top: message.username, bottom: message.text ?? "" };
}

/** La barra de herramientas recibe el botón. El panel sale fuera de la barra
 * para que los diálogos y el reproductor mantengan su orden de apilamiento. */
interface ChatDockPanelProps {
  group: GroupDetail;
  /** false fuera del grupo: no se muestra ni consulta nada, pero conserva su estado. */
  active: boolean;
  mobile: boolean;
  triggerSlot: HTMLElement | null;
  mobileOpen: boolean;
  onMobileOpenChange: (open: boolean) => void;
  /** Ancho real del panel (0 si colapsado/no aplica) — lo consume AppLayout
   * para reservarle hueco. Viene por prop (estado de React), no por una
   * variable CSS mutada a mano, porque un `transition` sobre una propiedad
   * cuyo valor depende de una custom property tocada vía `style.setProperty`
   * no anima en este entorno (se queda pillada en el valor inicial). */
  onDockWidthChange: (width: number) => void;
}

export function ChatDockPanel({
  group,
  active,
  mobile,
  triggerSlot,
  mobileOpen,
  onMobileOpenChange,
  onDockWidthChange,
}: ChatDockPanelProps) {
  const gid = group.id;
  const { user } = useAuth();
  const { data: session } = useChatSession(active ? gid : "");
  const { data: messages } = useChatMessages(gid, { enabled: active && !!session });
  const startSession = useStartSession(gid);
  const endSession = useEndSession(gid);
  const sendMessage = useSendChatMessage(gid);
  const toast = useToast();

  const [collapsed, setCollapsed] = useState(() => {
    try {
      return window.localStorage.getItem(COLLAPSED_STORAGE_KEY) !== "0";
    } catch {
      return true;
    }
  });
  const [text, setText] = useState("");
  const [confirmingEnd, setConfirmingEnd] = useState(false);
  // Compartido entre escritorio (cambia el contenido del panel) y móvil
  // (abre la bandeja apilada) — no distinto de "cuál tirada estoy viendo",
  // sino "qué categoría del menú fijo estoy usando ahora mismo".
  const [rollCategory, setRollCategory] = useState<Category | null>(null);

  // Si el máster finaliza la partida con la bandeja de tiradas abierta, se
  // descarta la categoría: si no, la hoja móvil seguiría inerte.
  if (session === null && rollCategory) setRollCategory(null);

  const lastMessage = messages?.at(-1);
  const panelOpen = mobile ? mobileOpen : !collapsed;
  const [lastSeenId, setLastSeenId] = useState<string | null>(null);
  if (panelOpen && lastMessage && lastSeenId !== lastMessage.id) setLastSeenId(lastMessage.id);
  const hasUnread = !panelOpen && lastMessage && lastMessage.id !== lastSeenId;

  useEffect(() => {
    try {
      window.localStorage.setItem(COLLAPSED_STORAGE_KEY, collapsed ? "1" : "0");
    } catch {
      // El panel también debe funcionar cuando el almacenamiento está bloqueado.
    }
  }, [collapsed]);

  // En escritorio el resto de la página deja hueco para el chat.
  const panelRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const el = panelRef.current;
    if (!active || !el || collapsed || mobile) {
      onDockWidthChange(0);
      return;
    }
    onDockWidthChange(el.offsetWidth);
    const observer = new ResizeObserver(([entry]) =>
      onDockWidthChange(entry?.borderBoxSize[0]?.inlineSize ?? el.offsetWidth),
    );
    observer.observe(el);
    return () => {
      observer.disconnect();
      onDockWidthChange(0);
    };
  }, [active, collapsed, mobile, onDockWidthChange]);

  // En escritorio se puede trabajar en la ficha sin perder de vista el chat.
  // En pantallas intermedias el chat se superpone y se cierra al pulsar fuera.
  useEffect(() => {
    if (!active || !panelOpen) return;
    function handleOutside(event: PointerEvent) {
      if (
        !collapsed &&
        window.matchMedia("(min-width: 640px) and (max-width: 1099px)").matches &&
        !triggerSlot?.contains(event.target as Node) &&
        !panelRef.current?.contains(event.target as Node)
      )
        setCollapsed(true);
    }
    function handleEscape(event: KeyboardEvent) {
      if (event.key !== "Escape" || document.querySelector("dialog[open]")) return;
      if (rollCategory) setRollCategory(null);
      else if (mobileOpen) onMobileOpenChange(false);
      else if (
        panelRef.current?.contains(event.target as Node) ||
        triggerSlot?.contains(event.target as Node)
      )
        setCollapsed(true);
    }
    document.addEventListener("pointerdown", handleOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("pointerdown", handleOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [active, collapsed, panelOpen, mobileOpen, onMobileOpenChange, rollCategory, triggerSlot]);

  // Hoja móvil y bandeja de tiradas: montadas siempre que estén "de camino"
  // a abrirse o cerrarse (no solo mientras open === true), para que la
  // transición de salida (deslizar hacia abajo + atenuar el scrim) llegue a
  // verse en vez de que React desmonte el nodo en el acto al cerrar. Antes
  // del `return null` de abajo a propósito — los hooks no pueden ser
  // condicionales.
  const mobileSheet = useMountTransition(mobileOpen, SHEET_TRANSITION_MS);
  const rollTray = useMountTransition(
    !!(mobileOpen && rollCategory && session),
    SHEET_TRANSITION_MS,
  );

  if (!active) return null;

  const isMaster = group.role === "MASTER";

  function handleStart() {
    startSession.mutate(undefined, {
      onError: (err) => toast.error(toErrorMessage(err, "No se pudo iniciar la sesión.")),
    });
  }

  function handleConfirmEnd() {
    endSession.mutate(undefined, {
      onSuccess: () => {
        toast.success("Sesión finalizada. El chat se ha borrado.");
        setConfirmingEnd(false);
        setRollCategory(null);
      },
      onError: (err) => toast.error(toErrorMessage(err, "No se pudo finalizar la sesión.")),
    });
  }

  function handleSend(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) return;
    sendMessage.mutate(
      { text: trimmed },
      {
        onSuccess: () => setText(""),
        onError: (err) => toast.error(toErrorMessage(err, "No se pudo enviar el mensaje.")),
      },
    );
  }

  function handleDownload() {
    if (!session) return;
    downloadChatAsText(group.name, session, messages ?? []);
  }

  function closeMobile() {
    onMobileOpenChange(false);
    setRollCategory(null);
  }

  const chatContent = (
    <ChatPanelContent
      isMaster={isMaster}
      session={session ?? null}
      messages={messages}
      characters={group.characters}
      text={text}
      onTextChange={setText}
      onSend={handleSend}
      isSending={sendMessage.isPending}
      onStart={handleStart}
      isStarting={startSession.isPending}
      confirmingEnd={confirmingEnd}
      onToggleConfirmEnd={() => setConfirmingEnd((v) => !v)}
      onConfirmEnd={handleConfirmEnd}
      onCancelConfirmEnd={() => setConfirmingEnd(false)}
      isEnding={endSession.isPending}
      onDownload={handleDownload}
      combatPanel={
        !confirmingEnd && (
          <CombatPanel
            groupId={gid}
            isMaster={isMaster}
            currentUserId={user?.id ?? ""}
            diceThemeColor={group.diceThemeColor}
            sessionActive={!!session}
            characters={group.characters}
          />
        )
      }
      bottomMenu={session && !confirmingEnd && <BattleMenu onSelect={setRollCategory} />}
    />
  );

  const desktopContent =
    rollCategory && session ? (
      <CharacterRollMenu
        characters={group.characters}
        currentUserId={user?.id ?? ""}
        isMaster={isMaster}
        diceThemeColor={group.diceThemeColor}
        initialCategory={rollCategory}
        onRolled={() => setRollCategory(null)}
        onClose={() => setRollCategory(null)}
      />
    ) : (
      chatContent
    );

  return (
    <>
      {triggerSlot &&
        createPortal(
          <button
            type="button"
            className="chat-trigger"
            aria-label="Chat y dados"
            aria-expanded={panelOpen}
            title={
              lastMessage
                ? `${peekPreview(lastMessage).top} · ${peekPreview(lastMessage).bottom}`
                : "Chat y dados"
            }
            onClick={() => {
              if (mobile) onMobileOpenChange(true);
              else setCollapsed(!collapsed);
            }}
          >
            <Icon icon={MessageCircle} size={17} />
            <span>
              Chat<span className="hidden sm:inline"> y dados</span>
            </span>
            {session && (
              <span
                className={`absolute right-0 top-0 h-2 w-2 rounded-full ${hasUnread ? "bg-gold" : "bg-moss"}`}
                aria-label={hasUnread ? "Mensajes sin leer" : "Partida activa"}
              />
            )}
          </button>,
          triggerSlot,
        )}
      <div className="hidden sm:block">
        <div
          ref={panelRef}
          aria-hidden={collapsed}
          inert={collapsed}
          className={`fixed right-0 top-0 z-[25] flex h-full w-[clamp(380px,28vw,560px)] max-w-[90vw] flex-col border-l border-rule bg-surface shadow-[-4px_0_16px_-4px_rgba(0,0,0,0.25)] transition-transform duration-200 ${
            collapsed ? "[transform:translateX(100%)]" : "[transform:translateX(0)]"
          }`}
        >
          <div className="flex items-center justify-between border-b border-rule px-5 py-4">
            <h2 className="truncate font-display text-lg font-medium">Chat — {group.name}</h2>
            <button
              type="button"
              onClick={() => setCollapsed(true)}
              aria-label="Plegar chat"
              className="icon-btn"
            >
              <Icon icon={X} size={16} />
            </button>
          </div>
          <div
            className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain px-4 py-3"
            style={{ paddingBottom: "calc(var(--player-bar-height, 0px) + 1rem)" }}
          >
            {!mobile && desktopContent}
          </div>
        </div>
      </div>

      <div className="sm:hidden">
        {mobileSheet.shouldRender && (
          <>
            <div
              role="presentation"
              onClick={closeMobile}
              className={`fixed inset-0 z-40 bg-abyss/40 transition-opacity duration-200 ${
                mobileSheet.visible ? "opacity-100" : "opacity-0"
              }`}
            />
            <div
              role="dialog"
              aria-modal="true"
              aria-label={`Chat — ${group.name}`}
              inert={!!rollCategory || !mobileOpen}
              className={`fixed inset-x-0 bottom-0 z-40 flex h-[82dvh] flex-col overflow-hidden rounded-t-lg border-t border-rule bg-surface transition-transform duration-200 ${
                mobileSheet.visible ? "[transform:translateY(0)]" : "[transform:translateY(100%)]"
              }`}
            >
              <div className="flex items-center justify-between border-b border-rule px-4 py-3">
                <h2 className="truncate font-display text-base font-medium">Chat — {group.name}</h2>
                <button
                  type="button"
                  onClick={closeMobile}
                  autoFocus
                  aria-label="Cerrar"
                  className="icon-btn"
                >
                  <Icon icon={X} size={16} />
                </button>
              </div>
              <div className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain px-4 py-3">
                {chatContent}
              </div>
            </div>

            {rollTray.shouldRender && (
              <>
                <div
                  role="presentation"
                  onClick={() => setRollCategory(null)}
                  className={`fixed inset-0 z-40 bg-abyss/40 transition-opacity duration-200 ${
                    rollTray.visible ? "opacity-100" : "opacity-0"
                  }`}
                />
                <div
                  role="dialog"
                  aria-modal="true"
                  aria-label="Tiradas"
                  className={`fixed inset-x-0 bottom-0 top-[14%] z-40 flex flex-col overflow-hidden rounded-t-lg border-t border-rule bg-surface shadow-[0_-8px_22px_-6px_rgba(0,0,0,0.35)] transition-transform duration-200 ${
                    rollTray.visible ? "[transform:translateY(0)]" : "[transform:translateY(100%)]"
                  }`}
                >
                  <div className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain px-4 py-3">
                    <CharacterRollMenu
                      characters={group.characters}
                      currentUserId={user?.id ?? ""}
                      isMaster={isMaster}
                      diceThemeColor={group.diceThemeColor}
                      initialCategory={rollCategory ?? undefined}
                      onRolled={() => setRollCategory(null)}
                      onClose={() => setRollCategory(null)}
                    />
                  </div>
                </div>
              </>
            )}
          </>
        )}
      </div>
    </>
  );
}

const rollIcons = { attacks: Swords, items: Backpack, saves: ShieldCheck, skills: Sparkles };
function BattleMenu({ onSelect }: { onSelect: (category: Category) => void }) {
  return (
    <div className="mb-2 grid grid-cols-2 gap-1.5 sm:gap-2.5">
      {(Object.keys(CATEGORY_LABELS) as Category[]).map((cat) => (
        <button
          key={cat}
          type="button"
          onClick={() => onSelect(cat)}
          className="flex items-center gap-2 rounded-sm border border-rule bg-layer/70 px-3 py-2.5 text-left text-sm font-medium hover:border-accent/60 hover:bg-layer"
        >
          <Icon icon={rollIcons[cat]} className="text-accent" size={16} /> {CATEGORY_LABELS[cat]}
        </button>
      ))}
    </div>
  );
}

interface ChatPanelContentProps {
  isMaster: boolean;
  session: { id: string; startedAt: string } | null;
  messages: ChatMessageDto[] | undefined;
  characters: CharacterRosterEntry[];
  text: string;
  onTextChange: (text: string) => void;
  onSend: (e: React.FormEvent) => void;
  isSending: boolean;
  onStart: () => void;
  isStarting: boolean;
  confirmingEnd: boolean;
  onToggleConfirmEnd: () => void;
  onConfirmEnd: () => void;
  onCancelConfirmEnd: () => void;
  isEnding: boolean;
  onDownload: () => void;
  /** Rastreador de combate (ver features/combat/CombatPanel) — entre el aviso de sesión y la lista de mensajes. */
  combatPanel?: React.ReactNode;
  /** Se renderiza entre la lista de mensajes y el formulario — el menú fijo de tiradas (ver BattleMenu). */
  bottomMenu?: React.ReactNode;
}

function ChatPanelContent({
  isMaster,
  session,
  messages,
  characters,
  text,
  onTextChange,
  onSend,
  isSending,
  onStart,
  isStarting,
  confirmingEnd,
  onToggleConfirmEnd,
  onConfirmEnd,
  onCancelConfirmEnd,
  isEnding,
  onDownload,
  combatPanel,
  bottomMenu,
}: ChatPanelContentProps) {
  if (!session) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
        <Icon icon={Dices} size={38} className="mb-1 text-accent" />
        <h3 className="section-title">Chat y dados</h3>
        <p className="max-w-72 text-sm leading-relaxed text-ink-muted">
          {isMaster
            ? "Inicia la partida para conversar, tirar dados y llevar los turnos de combate."
            : "Cuando el máster inicie la partida podrás escribir y tirar dados con tu grupo."}
        </p>
        {isMaster && (
          <Button onClick={onStart} isLoading={isStarting} loadingText="Iniciando...">
            Iniciar partida
          </Button>
        )}
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-ink-muted">
          <span className="font-semibold text-moss">
            En directo · {formatTime(session.startedAt)}
          </span>{" "}
          · El chat se borra al finalizar.
        </p>
        <div className="flex shrink-0 flex-wrap justify-end gap-1.5 sm:gap-2">
          <Button variant="ghost" onClick={onDownload} className="!px-3 !py-1.5 !text-xs">
            Descargar
          </Button>
          {isMaster && (
            <Button
              variant="danger"
              onClick={onToggleConfirmEnd}
              className="!px-3 !py-1.5 !text-xs"
            >
              Finalizar
            </Button>
          )}
        </div>
      </div>

      {confirmingEnd && (
        <ConfirmPanel
          message="Vas a finalizar la sesión: todos los mensajes se borrarán y no se pueden recuperar."
          confirmLabel="Confirmar fin de sesión"
          loadingText="Finalizando..."
          isLoading={isEnding}
          onConfirm={onConfirmEnd}
          onCancel={onCancelConfirmEnd}
          className="mb-3 border-t-0 pt-0"
        />
      )}

      <div className="max-h-[42dvh] shrink-0 overflow-y-auto">{combatPanel}</div>

      <ChatMessages messages={messages} characters={characters} />

      {bottomMenu}

      <form onSubmit={onSend} className="flex items-end gap-2">
        <TextField
          label="Mensaje"
          hideLabel
          wrapperClassName="mb-0 flex-1"
          placeholder="Escribe un mensaje..."
          value={text}
          onChange={(e) => onTextChange(e.target.value)}
          maxLength={500}
        />
        <Button
          type="submit"
          disabled={!text.trim()}
          isLoading={isSending}
          loadingText="..."
          aria-label="Enviar mensaje"
        >
          <Icon icon={Send} size={18} />
        </Button>
      </form>
    </div>
  );
}

function ChatMessages({
  messages,
  characters,
}: {
  messages: ChatMessageDto[] | undefined;
  characters: CharacterRosterEntry[];
}) {
  return (
    <ul className="mb-3 min-h-24 flex-1 space-y-2 overflow-y-auto">
      {(!messages || messages.length === 0) && (
        <li className="rounded-sm border border-dashed border-rule-strong px-4 py-6 text-center text-sm text-ink-muted">
          Todavía no hay mensajes en esta sesión.
        </li>
      )}
      {messages?.map((message) => (
        <MessageRow key={message.id} message={message} characters={characters} />
      ))}
    </ul>
  );
}

function MessageRow({
  message,
  characters,
}: {
  message: ChatMessageDto;
  characters: CharacterRosterEntry[];
}) {
  if (message.kind === "COMBAT") {
    return (
      <li className="px-2 py-1 text-center text-xs italic text-ink-muted">
        <Icon icon={Swords} size={14} className="mr-1 inline" /> {message.text}
      </li>
    );
  }

  if (message.kind === "ROLL" && message.roll) {
    const roll = message.roll;
    const character = characters.find((c) => c.id === roll.characterId);
    const portraitName = roll.characterName ?? message.username;
    return (
      <li className="flex overflow-hidden rounded-sm border border-accent/45">
        <div className="w-1 shrink-0 bg-accent" aria-hidden="true" />
        <div className="flex flex-1 items-center gap-2 bg-accent/[0.06] p-2 sm:gap-3 sm:p-3">
          <div className="shrink-0">
            <PortraitCircle
              url={character?.portraitUrl ?? null}
              name={portraitName}
              sizeClassName="h-[26px] w-[26px] sm:h-9 sm:w-9"
            />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline justify-between gap-2">
              <span className="truncate text-xs text-ink sm:text-sm">
                <span className="font-semibold text-accent">
                  {roll.characterName ?? message.username}
                </span>
                {" — "}
                {roll.label}
              </span>
              <span className="whitespace-nowrap text-[0.65rem] text-ink-muted sm:text-xs">
                {formatTime(message.createdAt)}
              </span>
            </div>
            <div className="truncate text-[0.65rem] text-ink-muted sm:text-xs">{roll.formula}</div>
          </div>
          <span className="shrink-0 font-display text-lg font-semibold text-accent sm:text-2xl">
            {roll.total}
          </span>
        </div>
      </li>
    );
  }

  return (
    <li className="rounded-sm border border-rule bg-surface p-2.5 sm:p-3">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-xs font-semibold text-ink sm:text-sm">{message.username}</span>
        <span className="whitespace-nowrap text-[0.65rem] text-ink-muted sm:text-xs">
          {formatTime(message.createdAt)}
        </span>
      </div>
      <p className="mt-1 whitespace-pre-line text-sm text-ink [overflow-wrap:anywhere]">
        {message.text}
      </p>
    </li>
  );
}
