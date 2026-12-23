import { lazy, type ComponentType } from "react";

const RELOADED_AT_KEY = "chunkReload.at";
const RELOAD_COOLDOWN_MS = 60_000;

/** Como mucho una recarga por minuto, para no entrar en bucle si el fallo persiste. */
function claimReload(): boolean {
  try {
    const last = Number(window.sessionStorage.getItem(RELOADED_AT_KEY));
    if (Date.now() - last < RELOAD_COOLDOWN_MS) return false;
    window.sessionStorage.setItem(RELOADED_AT_KEY, String(Date.now()));
    return true;
  } catch {
    return false;
  }
}

async function serverResponds(): Promise<boolean> {
  try {
    return (await fetch("/", { method: "HEAD", cache: "no-store" })).ok;
  } catch {
    return false;
  }
}

/**
 * `lazy` que sobrevive a un despliegue: una pestaña abierta con la versión
 * anterior pide archivos que ya no existen, y recargar trae la nueva. Sin
 * conexión no se recarga (el navegador mostraría su página de error): el
 * fallo llega al ErrorBoundary.
 */
export function lazyWithReload(load: () => Promise<{ default: ComponentType }>) {
  return lazy(async () => {
    try {
      return await load();
    } catch (error) {
      if (!(await serverResponds()) || !claimReload()) throw error;
      window.location.reload();
      // Sin resolver: se mantiene el esqueleto hasta que la recarga surta efecto.
      return new Promise<never>(() => {});
    }
  });
}
