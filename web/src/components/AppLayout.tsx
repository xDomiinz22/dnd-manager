import type { GroupDetail } from "@dnd-manager/shared";
import {
  BookOpen,
  ChevronDown,
  House,
  LogOut,
  Map,
  Music2,
  Shield,
  Skull,
  UsersRound,
} from "lucide";
import { SkeletonPage } from "./ui/Skeleton";
import { Suspense, useEffect, useRef, useState, type RefCallback } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useLogout } from "../features/auth/hooks";
import {
  AmbientPlayerProvider,
  useAmbientPlayerContext,
} from "../features/music/AmbientPlayerContext";
import { useGroupDetail } from "../features/groups/hooks";
import { useCurrentGroupId } from "../features/chat/useCurrentGroupId";
import { ChatDockPanel } from "../features/chat/ChatDockPanel";
import { useCloseOnOutsideClick } from "../lib/useCloseOnOutsideClick";
import { ErrorBoundary } from "./ErrorBoundary";
import { MiniPlayerBar } from "./music/MiniPlayerBar";
import { TempQueueLauncher } from "./music/TempQueueLauncher";
import { Wordmark } from "./ui/BrandMark";
import { Button } from "./ui/Button";
import { ThemeToggle } from "./ui/ThemeToggle";
import { Icon } from "./ui/Icon";
import { PortraitCircle } from "./character/PortraitCircle";
import { toErrorMessage, useToast } from "./ui/Toast";
import "./workspace.css";

type MobileSheet = "chat" | "queue" | null;

const mainLinks = [
  { to: "/", text: "Inicio", icon: House },
  { to: "/groups", text: "Grupos", icon: UsersRound },
  { to: "/characters", text: "Mis personajes", icon: Shield },
];

const groupLinks = [
  { path: "", text: "Grupo", icon: UsersRound },
  { path: "/journal", text: "Diario", icon: BookOpen },
  { path: "/map", text: "Mapas", icon: Map },
  { path: "/music", text: "Música", icon: Music2 },
  { path: "/enemies", text: "Enemigos", icon: Skull },
];

function Account() {
  const { user } = useAuth();
  const logout = useLogout();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useCloseOnOutsideClick(ref, () => setOpen(false));

  if (!user) return null;
  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        className="flex items-center gap-2 rounded-full hover:text-accent"
        onClick={() => setOpen(!open)}
        aria-label={`Cuenta de ${user.username}`}
        aria-expanded={open}
      >
        <PortraitCircle name={user.username} url={user.avatarUrl} size={34} />
        <span className="user-name hidden max-w-32 truncate text-sm font-medium lg:block">
          {user.username}
        </span>
        <Icon icon={ChevronDown} size={15} className="text-ink-muted" />
      </button>
      {open && (
        <div className="panel absolute right-0 top-full z-40 mt-3 w-60 overflow-hidden p-2 shadow-xl">
          <div className="mb-1 border-b border-rule px-2.5 py-3 text-sm">
            <p className="truncate font-semibold">{user.username}</p>
            <p className="truncate text-ink-muted">{user.email}</p>
          </div>
          <Button
            className="w-full justify-start border-transparent"
            variant="ghost"
            onClick={() =>
              logout.mutate(undefined, {
                onError: (error) =>
                  toast.error(toErrorMessage(error, "No se pudo cerrar la sesión.")),
              })
            }
            isLoading={logout.isPending}
            loadingText="Saliendo…"
          >
            <Icon icon={LogOut} size={17} /> Cerrar sesión
          </Button>
        </div>
      )}
    </div>
  );
}

function Header({
  group,
  chatSlot,
}: {
  group?: GroupDetail;
  chatSlot: RefCallback<HTMLDivElement>;
}) {
  return (
    <>
      <header className="app-header">
        <div className="header-inner">
          <Link to="/" className="flex items-center" aria-label="Umbral, inicio">
            <Wordmark />
          </Link>
          <nav className="main-nav" aria-label="Principal">
            {mainLinks.map(({ to, text, icon }) => (
              <NavLink key={to} to={to}>
                <Icon icon={icon} size={17} />
                {text}
              </NavLink>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-3 sm:gap-5">
            <ThemeToggle />
            <span className="h-6 w-px bg-rule" aria-hidden="true" />
            <Account />
          </div>
        </div>
      </header>
      {group && (
        <div className="group-toolbar sticky top-0 z-20 border-b border-rule bg-canvas">
          <div className="group-tools">
            <Link className="group-name" to={`/groups/${group.id}`} title={group.name}>
              {group.name}
            </Link>
            <nav className="group-nav" aria-label="Herramientas del grupo">
              {groupLinks.map(({ path, text, icon }) => (
                <NavLink key={path} to={`/groups/${group.id}${path}`} end={!path}>
                  <Icon icon={icon} size={16} />
                  {text}
                </NavLink>
              ))}
            </nav>
            <div className="chat-slot" ref={chatSlot} />
          </div>
        </div>
      )}
    </>
  );
}

export function AppLayout() {
  return (
    <AmbientPlayerProvider>
      <AppLayoutContent />
    </AmbientPlayerProvider>
  );
}

function AppLayoutContent() {
  const { containerRef } = useAmbientPlayerContext();
  const groupId = useCurrentGroupId();
  const { pathname } = useLocation();
  const { data: group } = useGroupDetail(groupId ?? "");
  // El chat sigue montado (oculto) al salir del grupo o mientras carga una
  // ficha, para no perder el borrador ni qué mensajes se han leído.
  const [chatGroup, setChatGroup] = useState<GroupDetail | null>(null);
  if (group && group !== chatGroup) setChatGroup(group);
  const [activeMobileSheet, setActiveMobileSheet] = useState<MobileSheet>(null);
  const [mobile, setMobile] = useState(() => window.matchMedia("(width < 40rem)").matches);
  useEffect(() => {
    const media = window.matchMedia("(width < 40rem)");
    function updateSize() {
      setMobile(media.matches);
      setActiveMobileSheet(null);
    }
    media.addEventListener("change", updateSize);
    return () => media.removeEventListener("change", updateSize);
  }, []);

  const [chatSlot, setChatSlot] = useState<HTMLDivElement | null>(null);
  const [chatDockWidth, setChatDockWidth] = useState(0);

  return (
    <div className="min-h-screen">
      {/* YouTube necesita un contenedor con tamaño incluso cuando solo se usa el audio. */}
      <div
        ref={containerRef}
        className="pointer-events-none fixed left-0 top-0 h-px w-px overflow-hidden opacity-0"
        aria-hidden="true"
      />
      <div
        className="app-frame"
        data-docked={chatDockWidth > 0 || undefined}
        style={{ paddingRight: chatDockWidth }}
      >
        <a
          href="#content"
          className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-surface focus:p-3"
        >
          Saltar al contenido
        </a>
        <Header group={group} chatSlot={setChatSlot} />
        <main id="content" className={groupId ? "in-group" : ""}>
          <Suspense
            fallback={
              <div className="page">
                <SkeletonPage />
              </div>
            }
          >
            <ErrorBoundary resetKey={pathname}>
              <Outlet />
            </ErrorBoundary>
          </Suspense>
        </main>
      </div>
      <MiniPlayerBar />
      <TempQueueLauncher
        mobileOpen={activeMobileSheet === "queue"}
        onMobileOpenChange={(open) => setActiveMobileSheet(open ? "queue" : null)}
      />
      {chatGroup && (
        <ChatDockPanel
          key={chatGroup.id}
          group={chatGroup}
          active={!!group}
          mobile={mobile}
          triggerSlot={chatSlot}
          mobileOpen={activeMobileSheet === "chat"}
          onMobileOpenChange={(open) => setActiveMobileSheet(open ? "chat" : null)}
          onDockWidthChange={setChatDockWidth}
        />
      )}
    </div>
  );
}
