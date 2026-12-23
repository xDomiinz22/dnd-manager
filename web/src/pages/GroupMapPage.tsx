import { ImageUp, Map as MapIcon, MapPinPlus, Minus, Pencil, Plus, RotateCcw, X } from "lucide";
import { Icon } from "../components/ui/Icon";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  TransformComponent,
  TransformWrapper,
  useControls,
  useTransformComponent,
} from "react-zoom-pan-pinch";
import {
  createMapPinSchema,
  type CreateMapPinInput,
  type GroupMap,
  type JournalTreeNode,
  type MapSummary,
  type UpdateMapPinInput,
} from "@dnd-manager/shared";
import { useGroupDetail } from "../features/groups/hooks";
import { useGroupJournal } from "../features/journal/hooks";
import {
  useCreateMap,
  useCreateMapPin,
  useDeleteMap,
  useDeleteMapPin,
  useGroupMap,
  useGroupMaps,
  useReplaceMapImage,
  useUpdateMapMeta,
  useUpdateMapPin,
} from "../features/map/hooks";
import { resizeImageForUpload } from "../lib/imageResize";
import { useCloseOnOutsideClick } from "../lib/useCloseOnOutsideClick";
import { MapTreeSidebar } from "../components/map/MapTreeSidebar";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { TextField } from "../components/ui/TextField";
import { SelectField } from "../components/ui/SelectField";
import { EmptyState } from "../components/ui/EmptyState";
import { ChapterHeading } from "../components/ui/ChapterHeading";
import { ConfirmPanel } from "../components/ui/ConfirmPanel";
import { SkeletonPage } from "../components/ui/Skeleton";
import { toErrorMessage, useToast } from "../components/ui/Toast";
import { MorphIcon } from "morphicons/react";

function flattenJournalPages(nodes: JournalTreeNode[], depth = 0): { id: string; label: string }[] {
  return nodes.flatMap((node) => [
    { id: node.id, label: `${"— ".repeat(depth)}${node.title}` },
    ...flattenJournalPages(node.children, depth + 1),
  ]);
}

export function GroupMapPage() {
  const { id: groupId } = useParams<{ id: string }>();
  const toast = useToast();
  const { data: group, isLoading: isLoadingGroup, isError: groupError } = useGroupDetail(groupId!);
  const {
    data: mapsList,
    isLoading: isLoadingMapsList,
    isError: mapsError,
  } = useGroupMaps(groupId!);
  const { data: journal } = useGroupJournal(groupId!);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [selectedMapId, setSelectedMapId] = useState<string | null>(null);
  const [isAddingMap, setIsAddingMap] = useState(false);
  const [isEditingMap, setIsEditingMap] = useState(false);
  const [isAddPinMode, setIsAddPinMode] = useState(false);
  const [addingPinAt, setAddingPinAt] = useState<{ x: number; y: number } | null>(null);
  const [selectedPinId, setSelectedPinId] = useState<string | null>(null);
  const [editingPinId, setEditingPinId] = useState<string | null>(null);
  const [deletingPinId, setDeletingPinId] = useState<string | null>(null);
  const [isDraggingFile, setIsDraggingFile] = useState(false);

  // Si no hay selección explícita todavía, o el mapa seleccionado ya no
  // existe (se borró en otra pestaña), cae al mapa del Mundo o al primero
  // disponible — derivado en cada render en vez de vía efecto, para no
  // encadenar un setState síncrono sobre el resultado de la query.
  const effectiveMapId =
    selectedMapId && mapsList?.some((m) => m.id === selectedMapId)
      ? selectedMapId
      : (mapsList?.find((m) => m.isWorld)?.id ?? mapsList?.[0]?.id ?? null);

  const {
    data: map,
    isLoading: isLoadingMap,
    isError: mapError,
  } = useGroupMap(groupId!, effectiveMapId);
  const createMap = useCreateMap(groupId!);
  const replaceMapImage = useReplaceMapImage(groupId!);

  const continents = useMemo(
    () => [...new Set((mapsList ?? []).map((m) => m.continent).filter((c): c is string => !!c))],
    [mapsList],
  );

  // Con datos en caché, un refresco fallido no debe tapar la página ni sus formularios.
  if ((groupError && !group) || (mapsError && !mapsList))
    return (
      <div className="page">
        <EmptyState icon={MapIcon} title="No se han podido cargar los mapas." />
      </div>
    );

  if (isLoadingGroup || isLoadingMapsList || !group) {
    return (
      <div className="page">
        <SkeletonPage rows={4} />
      </div>
    );
  }

  const isMaster = group.role === "MASTER";
  const journalPages = flattenJournalPages(journal?.pages ?? []);
  const selectedPin = map?.pins.find((p) => p.id === selectedPinId) ?? null;

  function selectMap(mapId: string) {
    setSelectedMapId(mapId);
    setSelectedPinId(null);
    setEditingPinId(null);
    setDeletingPinId(null);
    setAddingPinAt(null);
    setIsAddPinMode(false);
    setIsAddingMap(false);
    setIsEditingMap(false);
  }

  async function handleUploadFile(file: File) {
    let toUpload = file;
    try {
      // Vercel rechaza peticiones a funciones serverless por encima de
      // ~4.5MB (límite de plataforma, no configurable) antes de que nuestro
      // código las vea — se reescala/comprime aquí para no toparse con eso.
      toUpload = await resizeImageForUpload(file);
    } catch {
      // Si el redimensionado falla por lo que sea, se intenta con el original.
    }
    if (!mapsList || mapsList.length === 0) {
      createMap.mutate(
        { file: toUpload, title: "Mundo", continent: null },
        {
          onSuccess: (created) => {
            setSelectedMapId(created.id);
            toast.success("Mapa subido.");
          },
          onError: (err) => toast.error(toErrorMessage(err, "No se pudo subir el mapa.")),
        },
      );
      return;
    }
    if (!effectiveMapId) return;
    replaceMapImage.mutate(
      { mapId: effectiveMapId, file: toUpload },
      {
        onSuccess: () => toast.success("Mapa actualizado."),
        onError: (err) => toast.error(toErrorMessage(err, "No se pudo actualizar el mapa.")),
      },
    );
  }

  // El mapa ahora se puede arrastrar/ampliar (ver TransformWrapper más abajo),
  // así que un click ya no reemplaza la imagen — para eso está el botón
  // "Actualizar mapa" (o soltar un archivo encima). Solo sirve para situar
  // un pin nuevo, o para cerrar el popup de un pin abierto.
  function handleMapClick(e: React.MouseEvent<HTMLDivElement>) {
    if (!isMaster) return;
    if (isAddPinMode) {
      const rect = e.currentTarget.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width;
      const y = (e.clientY - rect.top) / rect.height;
      setAddingPinAt({ x, y });
      setSelectedPinId(null);
      return;
    }
    if (selectedPinId) {
      setSelectedPinId(null);
    }
  }

  function handleToggleAddPinMode() {
    setIsAddPinMode((v) => !v);
    setAddingPinAt(null);
    setSelectedPinId(null);
  }

  function handleDragOver(e: React.DragEvent) {
    if (!isMaster) return;
    e.preventDefault();
    setIsDraggingFile(true);
  }

  function handleDragLeave() {
    setIsDraggingFile(false);
  }

  function handleDrop(e: React.DragEvent) {
    if (!isMaster) return;
    e.preventDefault();
    setIsDraggingFile(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleUploadFile(file);
  }

  const hasMaps = !!mapsList && mapsList.length > 0;

  return (
    <div className="page">
      <datalist id="map-continents">
        {continents.map((c) => (
          <option key={c} value={c} />
        ))}
      </datalist>

      <ChapterHeading>Mapas de campaña</ChapterHeading>

      {isMaster && (
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) handleUploadFile(file);
            e.target.value = "";
          }}
        />
      )}

      {!hasMaps ? (
        isMaster ? (
          <div
            role="button"
            tabIndex={0}
            onClick={() => fileInputRef.current?.click()}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className={`cursor-pointer rounded-xl border border-dashed bg-surface px-6 py-16 text-center transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
              isDraggingFile ? "border-accent bg-layer/40" : "border-rule-strong hover:bg-layer/40"
            }`}
          >
            <Icon icon={ImageUp} className="mx-auto mb-4 text-accent" size={35} />
            <p className="section-title">Sube el mapa del mundo</p>
            <p className="mt-1 text-sm text-ink-muted">
              {createMap.isPending
                ? "Subiendo..."
                : "Selecciona una imagen o arrástrala aquí. Después podrás añadir mapas de cada región."}
            </p>
          </div>
        ) : (
          <EmptyState
            icon={MapIcon}
            title="Este grupo todavía no tiene un mapa."
            description="Los mapas aparecerán aquí cuando los suba el máster."
          />
        )
      ) : (
        <div className="flex flex-col gap-5 md:flex-row">
          <div className="flex flex-col gap-3 md:w-60 md:shrink-0">
            <MapTreeSidebar
              maps={mapsList ?? []}
              selectedMapId={effectiveMapId}
              onSelect={selectMap}
              isMaster={isMaster}
              onAddMap={() => setIsAddingMap((v) => !v)}
            />
            {isAddingMap && (
              <MapCreateForm
                groupId={groupId!}
                onDone={(newMapId) => selectMap(newMapId)}
                onCancel={() => setIsAddingMap(false)}
              />
            )}
          </div>

          <div className="min-w-0 flex-1">
            {map && (
              <div className="mb-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="section-title">{map.title}</h2>
                  {isMaster && (
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        variant="ghost"
                        title="Actualizar imagen"
                        aria-label="Actualizar imagen"
                        isLoading={replaceMapImage.isPending}
                        loadingText="Subiendo…"
                        onClick={() => fileInputRef.current?.click()}
                      >
                        <Icon icon={ImageUp} size={16} />{" "}
                        <span className="hidden sm:inline">Actualizar imagen</span>
                      </Button>
                      <Button
                        variant="ghost"
                        title="Editar mapa"
                        aria-label={isEditingMap ? "Cerrar edición" : "Editar mapa"}
                        onClick={() => setIsEditingMap((v) => !v)}
                      >
                        <Icon icon={Pencil} size={16} />{" "}
                        <span className="hidden sm:inline">
                          {isEditingMap ? "Cerrar edición" : "Editar mapa"}
                        </span>
                      </Button>
                      <Button
                        variant={isAddPinMode ? "secondary" : "primary"}
                        onClick={handleToggleAddPinMode}
                      >
                        <Icon icon={MapPinPlus} size={16} />
                        {isAddPinMode ? "Cancelar pin" : "Añadir pin"}
                      </Button>
                    </div>
                  )}
                </div>
                <p className={`mt-3 text-sm ${isAddPinMode ? "text-accent" : "text-ink-muted"}`}>
                  {isAddPinMode
                    ? "Elige un punto del mapa para colocar el pin."
                    : "Arrastra para moverte. Usa la rueda o pellizca para cambiar el zoom."}
                </p>
              </div>
            )}

            {isEditingMap && map && (
              <MapEditForm
                groupId={groupId!}
                map={map}
                onDone={() => setIsEditingMap(false)}
                onCancel={() => setIsEditingMap(false)}
                onDeleted={() => {
                  setIsEditingMap(false);
                  setSelectedMapId(null);
                }}
              />
            )}

            {mapError && !map ? (
              <EmptyState icon={MapIcon} title="No se ha podido abrir este mapa." />
            ) : !map || isLoadingMap ? (
              <div className="flex h-[40vh] items-center justify-center text-ink-muted">
                Cargando mapa...
              </div>
            ) : (
              <>
                <div
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop}
                  // Proporción real del mapa desde el propio DTO (map.width/height,
                  // capturados en la subida — ver mapService), no del `onLoad` de
                  // la imagen en el cliente: esperar a que la imagen cargue en el
                  // navegador para conocer su tamaño metía un cambio de layout a
                  // medio pintar (caja genérica → caja con la proporción real) que
                  // TransformWrapper nunca volvía a recalcular, dejando el mapa
                  // descuadrado la primera vez que se abría cada mapa.
                  style={{ aspectRatio: `${map.width} / ${map.height}`, maxHeight: "70vh" }}
                  className={`relative isolate mx-auto w-fit max-w-full select-none overflow-hidden rounded-xl border transition-colors ${
                    isDraggingFile ? "border-accent" : "border-rule-strong"
                  }`}
                >
                  <TransformWrapper
                    key={map.id}
                    initialScale={1}
                    minScale={1}
                    maxScale={6}
                    centerOnInit
                    limitToBounds
                    doubleClick={{ mode: "toggle" }}
                    disabled={isAddPinMode}
                  >
                    <MapZoomControls />
                    <TransformComponent
                      wrapperClass="!h-full !w-full"
                      contentClass={isAddPinMode ? "!cursor-crosshair" : ""}
                    >
                      <div
                        role="presentation"
                        onClick={handleMapClick}
                        className="relative h-full w-full"
                      >
                        <img
                          src={map.imageUrl}
                          alt={map.title}
                          className="block h-full w-full"
                          draggable={false}
                        />
                        {map.pins.map((pin) => (
                          <div
                            key={pin.id}
                            style={{ left: `${pin.x * 100}%`, top: `${pin.y * 100}%` }}
                            className="absolute z-10"
                          >
                            <FixedScale>
                              <button
                                type="button"
                                aria-label={pin.title}
                                onClick={(e) => {
                                  // stopPropagation impide que este click llegue al listener
                                  // de useCloseOnOutsideClick del formulario de edición (está
                                  // en document, y stopPropagation corta el burbujeo antes de
                                  // llegar ahí) — sin este reset explícito, editar un pin y
                                  // luego pinchar cualquier pin (el mismo u otro) dejaba
                                  // editingPinId "colgado" y la edición reaparecía al
                                  // reseleccionar ese pin.
                                  e.stopPropagation();
                                  setIsAddPinMode(false);
                                  setAddingPinAt(null);
                                  setEditingPinId(null);
                                  setSelectedPinId(selectedPinId === pin.id ? null : pin.id);
                                }}
                                className="h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-canvas bg-accent shadow-md transition-transform hover:scale-125 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                              />
                            </FixedScale>
                          </div>
                        ))}
                        {addingPinAt && !selectedPin && (
                          <div
                            style={{
                              left: `${addingPinAt.x * 100}%`,
                              top: `${addingPinAt.y * 100}%`,
                            }}
                            className="pointer-events-none absolute z-10"
                          >
                            <FixedScale>
                              <div className="h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-accent bg-canvas" />
                            </FixedScale>
                          </div>
                        )}
                        {selectedPin && editingPinId !== selectedPin.id && (
                          <div
                            style={{
                              left: `${selectedPin.x * 100}%`,
                              top: `${selectedPin.y * 100}%`,
                            }}
                            className="absolute z-20"
                          >
                            <FixedScale>
                              <div
                                className="-translate-x-1/2 -translate-y-[calc(100%+14px)]"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <PinPopup
                                  pin={selectedPin}
                                  groupId={groupId!}
                                  mapId={map.id}
                                  isMaster={isMaster}
                                  linkedMap={
                                    mapsList?.find((m) => m.id === selectedPin.linkedMapId) ?? null
                                  }
                                  onGoToLinkedMap={() => {
                                    if (selectedPin.linkedMapId) selectMap(selectedPin.linkedMapId);
                                  }}
                                  onClose={() => setSelectedPinId(null)}
                                  onEdit={() => setEditingPinId(selectedPin.id)}
                                  onDelete={() => setDeletingPinId(selectedPin.id)}
                                  deleteConfirming={deletingPinId === selectedPin.id}
                                  onCancelDelete={() => setDeletingPinId(null)}
                                  onDeleted={() => {
                                    setDeletingPinId(null);
                                    setSelectedPinId(null);
                                  }}
                                />
                              </div>
                            </FixedScale>
                          </div>
                        )}
                      </div>
                    </TransformComponent>
                  </TransformWrapper>
                  {(isDraggingFile || replaceMapImage.isPending) && (
                    <div className="pointer-events-none absolute inset-0 z-40 flex items-center justify-center bg-abyss/50 text-center font-display text-lg tracking-wide text-ivory">
                      {replaceMapImage.isPending
                        ? "Subiendo..."
                        : "Suelta la imagen para reemplazar el mapa"}
                    </div>
                  )}
                </div>

                {selectedPin && editingPinId === selectedPin.id && (
                  <PinForm
                    groupId={groupId!}
                    mapId={map.id}
                    maps={mapsList ?? []}
                    journalPages={journalPages}
                    initial={selectedPin}
                    onDone={() => setEditingPinId(null)}
                    onCancel={() => setEditingPinId(null)}
                  />
                )}

                {addingPinAt && isMaster && !selectedPin && (
                  <PinForm
                    key={`${addingPinAt.x}-${addingPinAt.y}`}
                    groupId={groupId!}
                    mapId={map.id}
                    maps={mapsList ?? []}
                    journalPages={journalPages}
                    position={addingPinAt}
                    onDone={() => {
                      setIsAddPinMode(false);
                      setAddingPinAt(null);
                    }}
                    onCancel={() => {
                      setIsAddPinMode(false);
                      setAddingPinAt(null);
                    }}
                  />
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

const ZOOM_BUTTON_CLASSES =
  "flex h-8 w-8 items-center justify-center rounded-sm border border-rule-strong bg-surface leading-none text-ink shadow-[0_2px_8px_-2px_rgba(0,0,0,0.3)] hover:bg-layer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

/**
 * Sustituye a `KeepScale` de la librería: esta contra-escala un hijo para
 * que mantenga un tamaño de pantalla constante pese al zoom del mapa, pero
 * solo actualiza su transform dentro de `instance.onChange(...)` — nunca al
 * montarse. Un pin o el popup de un pin que se monta mientras el mapa ya
 * está ampliado sale enorme (sin contra-escalar) hasta el siguiente
 * pellizco/scroll que dispare ese evento. `useTransformComponent` sí calcula
 * el valor inicial de forma síncrona en el primer render, así que no tiene
 * ese hueco.
 */
function FixedScale({ children }: { children: React.ReactNode }) {
  const scale = useTransformComponent(({ state }) => state.scale);
  // transformOrigin: "0 0" es la clave — sin esto, el contra-escalado pivota
  // sobre el CENTRO de esta caja, que a su vez está Z veces más lejos del
  // punto de anclaje real (el propio div, antes de contra-escalar, ya viene
  // Z veces más grande/lejos por el zoom del mapa) — con zoom alto, el
  // resultado se desplazaba cientos de píxeles del pin. Con el origen en la
  // esquina superior izquierda (que sí coincide con el punto de anclaje real,
  // fijado por left/top% en el div padre), el contra-escalado se queda fijo
  // ahí y cualquier translate posterior (centrado, "flotar encima"...) opera
  // ya en píxeles reales correctos.
  return <div style={{ transform: `scale(${1 / scale})`, transformOrigin: "0 0" }}>{children}</div>;
}

/**
 * Controles de zoom (+/−/restablecer) superpuestos al mapa. Van en su propio
 * componente porque necesitan `useControls()`, que lee del contexto de
 * TransformWrapper — usado así (hook en un hijo) en vez de la función
 * render-prop de `children`, cuyos zoomIn/zoomOut/resetTransform resultaron
 * no estar realmente conectados a la instancia activa en esta versión de la
 * librería (verificado: la rueda del ratón sí funciona, esos closures no).
 */
function MapZoomControls() {
  const { zoomIn, zoomOut, resetTransform } = useControls();
  return (
    <div className="absolute right-2 top-2 z-30 flex gap-1 sm:flex-col">
      <button
        type="button"
        onClick={() => zoomIn()}
        aria-label="Ampliar"
        className={ZOOM_BUTTON_CLASSES}
      >
        <MorphIcon icon={Plus} size={16} />
      </button>
      <button
        type="button"
        onClick={() => zoomOut()}
        aria-label="Reducir"
        className={ZOOM_BUTTON_CLASSES}
      >
        <MorphIcon icon={Minus} size={16} />
      </button>
      <button
        type="button"
        onClick={() => resetTransform()}
        aria-label="Restablecer vista"
        title="Restablecer vista"
        className={`${ZOOM_BUTTON_CLASSES} text-xs`}
      >
        <Icon icon={RotateCcw} size={15} />
      </button>
    </div>
  );
}

function MapCreateForm({
  groupId,
  onDone,
  onCancel,
}: {
  groupId: string;
  onDone: (mapId: string) => void;
  onCancel: () => void;
}) {
  const toast = useToast();
  const createMap = useCreateMap(groupId);
  const formRef = useRef<HTMLDivElement>(null);
  useCloseOnOutsideClick(formRef, onCancel);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [title, setTitle] = useState("");
  const [continent, setContinent] = useState("");
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const raf = requestAnimationFrame(() => setVisible(true));
    return () => cancelAnimationFrame(raf);
  }, []);

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !title.trim()) return;
    createMap.mutate(
      { file, title: title.trim(), continent: continent.trim() || null },
      {
        onSuccess: (created) => {
          toast.success("Mapa creado.");
          onDone(created.id);
        },
        onError: (err) => toast.error(toErrorMessage(err, "No se pudo crear el mapa.")),
      },
    );
  }

  return (
    <div
      ref={formRef}
      className={`transition-[opacity,transform] duration-150 ease-out ${
        visible ? "[transform:translateY(0)] opacity-100" : "[transform:translateY(-4px)] opacity-0"
      }`}
    >
      <Card>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handleFileChange}
        />
        <TextField
          label="Título de la zona"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Puerto Gris"
        />
        <TextField
          label="Continente (opcional)"
          value={continent}
          onChange={(e) => setContinent(e.target.value)}
          list="map-continents"
          placeholder="Costa Esmeralda"
        />
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="secondary"
            isLoading={createMap.isPending}
            loadingText="Subiendo..."
            disabled={!title.trim()}
            onClick={() => fileInputRef.current?.click()}
          >
            Seleccionar imagen
          </Button>
          <Button type="button" variant="ghost" onClick={onCancel} disabled={createMap.isPending}>
            Cancelar
          </Button>
        </div>
      </Card>
    </div>
  );
}

function MapEditForm({
  groupId,
  map,
  onDone,
  onCancel,
  onDeleted,
}: {
  groupId: string;
  map: Pick<GroupMap, "id" | "title" | "continent" | "isWorld">;
  onDone: () => void;
  onCancel: () => void;
  onDeleted: () => void;
}) {
  const toast = useToast();
  const updateMeta = useUpdateMapMeta(groupId);
  const deleteMap = useDeleteMap(groupId);
  const [title, setTitle] = useState(map.title);
  const [continent, setContinent] = useState(map.continent ?? "");
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const formRef = useRef<HTMLDivElement>(null);
  useCloseOnOutsideClick(formRef, onCancel);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const raf = requestAnimationFrame(() => setVisible(true));
    return () => cancelAnimationFrame(raf);
  }, []);

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    updateMeta.mutate(
      {
        mapId: map.id,
        // El mapa del Mundo no muestra el campo de continente (el estado
        // `continent` se queda en "" para él), así que enviarlo siempre
        // resuelve a null para ese caso — el servidor lo ignoraría de todos
        // modos si viniera con un valor.
        input: { title: title.trim(), continent: continent.trim() || null },
      },
      {
        onSuccess: () => {
          toast.success("Mapa actualizado.");
          onDone();
        },
        onError: (err) => toast.error(toErrorMessage(err, "No se pudo actualizar el mapa.")),
      },
    );
  }

  return (
    <div
      ref={formRef}
      className={`transition-[opacity,transform] duration-150 ease-out ${
        visible ? "[transform:translateY(0)] opacity-100" : "[transform:translateY(-4px)] opacity-0"
      }`}
    >
      <Card as="form" onSubmit={handleSave} className="mb-4">
        <TextField label="Título" value={title} onChange={(e) => setTitle(e.target.value)} />
        {!map.isWorld && (
          <TextField
            label="Continente"
            value={continent}
            onChange={(e) => setContinent(e.target.value)}
            list="map-continents"
            placeholder="Sin sección"
          />
        )}
        <div className="flex flex-wrap gap-2">
          <Button type="submit" isLoading={updateMeta.isPending} loadingText="Guardando...">
            Guardar cambios
          </Button>
          <Button type="button" variant="ghost" onClick={onCancel} disabled={updateMeta.isPending}>
            Cancelar
          </Button>
          {!map.isWorld && (
            <Button
              type="button"
              variant="danger"
              onClick={() => setConfirmingDelete(true)}
              disabled={updateMeta.isPending}
            >
              Borrar mapa
            </Button>
          )}
        </div>
        {confirmingDelete && (
          <ConfirmPanel
            message={`Vas a borrar el mapa "${map.title}" y todos sus pines. No se puede deshacer.`}
            confirmLabel="Confirmar borrado"
            loadingText="Borrando..."
            isLoading={deleteMap.isPending}
            onConfirm={() =>
              deleteMap.mutate(map.id, {
                onSuccess: () => {
                  toast.success("Mapa borrado.");
                  onDeleted();
                },
                onError: (err) => toast.error(toErrorMessage(err, "No se pudo borrar el mapa.")),
              })
            }
            onCancel={() => setConfirmingDelete(false)}
          />
        )}
      </Card>
    </div>
  );
}

function PinPopup({
  pin,
  groupId,
  mapId,
  isMaster,
  linkedMap,
  onGoToLinkedMap,
  onClose,
  onEdit,
  onDelete,
  deleteConfirming,
  onCancelDelete,
  onDeleted,
}: {
  pin: GroupMap["pins"][number];
  groupId: string;
  mapId: string;
  isMaster: boolean;
  linkedMap: MapSummary | null;
  onGoToLinkedMap: () => void;
  onClose: () => void;
  onEdit: () => void;
  onDelete: () => void;
  deleteConfirming: boolean;
  onCancelDelete: () => void;
  onDeleted: () => void;
}) {
  const toast = useToast();
  const deletePin = useDeleteMapPin(groupId);

  function handleConfirmDelete() {
    deletePin.mutate(
      { mapId, pinId: pin.id },
      {
        onSuccess: () => {
          toast.success("Pin borrado.");
          onDeleted();
        },
        onError: (err) => toast.error(toErrorMessage(err, "No se pudo borrar el pin.")),
      },
    );
  }

  return (
    <Card className="w-56 !p-3 text-left shadow-xl">
      <div className="flex items-start justify-between gap-2">
        <h3 className="font-display text-sm tracking-wide text-accent">{pin.title}</h3>
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar"
          className="shrink-0 text-ink-muted hover:text-ink"
        >
          <Icon icon={X} size={14} />
        </button>
      </div>
      {pin.journalPageId && (
        <Link
          to={`/groups/${groupId}/journal/${pin.journalPageId}`}
          className="mt-1 block text-sm text-accent underline underline-offset-2 hover:text-ink"
        >
          Leer más en el diario →
        </Link>
      )}
      {linkedMap && (
        <button
          type="button"
          onClick={onGoToLinkedMap}
          className="mt-1 block text-left text-sm text-accent underline underline-offset-2 hover:text-ink"
        >
          Ir a {linkedMap.title} →
        </button>
      )}
      {isMaster && (
        <div className="mt-2 flex gap-2 border-t border-rule pt-2">
          <Button variant="ghost" onClick={onEdit}>
            Editar
          </Button>
          <Button variant="danger" onClick={onDelete}>
            Borrar
          </Button>
        </div>
      )}
      {deleteConfirming && (
        <ConfirmPanel
          message={`Vas a borrar el pin "${pin.title}" del mapa. No se puede deshacer.`}
          confirmLabel="Confirmar borrado"
          loadingText="Borrando..."
          isLoading={deletePin.isPending}
          onConfirm={handleConfirmDelete}
          onCancel={onCancelDelete}
        />
      )}
    </Card>
  );
}

function PinForm({
  groupId,
  mapId,
  maps,
  journalPages,
  position,
  initial,
  onDone,
  onCancel,
}: {
  groupId: string;
  mapId: string;
  maps: MapSummary[];
  journalPages: { id: string; label: string }[];
  position?: { x: number; y: number };
  initial?: GroupMap["pins"][number];
  onDone: () => void;
  onCancel: () => void;
}) {
  const toast = useToast();
  const createPin = useCreateMapPin(groupId);
  const updatePin = useUpdateMapPin(groupId);
  const formRef = useRef<HTMLDivElement>(null);
  useCloseOnOutsideClick(formRef, onCancel);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const raf = requestAnimationFrame(() => setVisible(true));
    return () => cancelAnimationFrame(raf);
  }, []);
  const linkableMaps = maps.filter((m) => m.id !== mapId);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<CreateMapPinInput>({
    resolver: zodResolver(createMapPinSchema),
    defaultValues: {
      x: initial?.x ?? position?.x ?? 0.5,
      y: initial?.y ?? position?.y ?? 0.5,
      title: initial?.title ?? "",
      journalPageId: initial?.journalPageId ?? "",
      linkedMapId: initial?.linkedMapId ?? "",
    },
  });

  function onSubmit(values: CreateMapPinInput) {
    const input = {
      ...values,
      journalPageId: values.journalPageId || null,
      linkedMapId: values.linkedMapId || null,
    };
    if (initial) {
      const update: UpdateMapPinInput = input;
      updatePin.mutate(
        { mapId, pinId: initial.id, input: update },
        {
          onSuccess: () => {
            toast.success("Pin actualizado.");
            onDone();
          },
          onError: (err) => toast.error(toErrorMessage(err, "No se pudo actualizar el pin.")),
        },
      );
      return;
    }
    createPin.mutate(
      { mapId, input },
      {
        onSuccess: () => {
          toast.success("Pin creado.");
          onDone();
        },
        onError: (err) => toast.error(toErrorMessage(err, "No se pudo crear el pin.")),
      },
    );
  }

  const isPending = createPin.isPending || updatePin.isPending;

  return (
    <div
      ref={formRef}
      className={`transition-[opacity,transform] duration-150 ease-out ${
        visible ? "[transform:translateY(0)] opacity-100" : "[transform:translateY(-4px)] opacity-0"
      }`}
    >
      <Card as="form" onSubmit={handleSubmit(onSubmit)} noValidate className="mt-4">
        <TextField label="Título" error={errors.title?.message} {...register("title")} />
        <SelectField label="Enlazar a página del diario (opcional)" {...register("journalPageId")}>
          <option value="">Ninguna</option>
          {journalPages.map((p) => (
            <option key={p.id} value={p.id}>
              {p.label}
            </option>
          ))}
        </SelectField>
        <SelectField
          label="Enlazar a otro mapa (opcional)"
          disabled={linkableMaps.length === 0}
          {...register("linkedMapId")}
        >
          <option value="">
            {linkableMaps.length === 0 ? "No hay otro mapa todavía" : "Ninguno"}
          </option>
          {linkableMaps.map((m) => (
            <option key={m.id} value={m.id}>
              {m.title}
              {m.continent ? ` (${m.continent})` : ""}
            </option>
          ))}
        </SelectField>
        <div className="flex gap-2">
          <Button type="submit" isLoading={isPending} loadingText="Guardando...">
            {initial ? "Guardar cambios" : "Crear pin"}
          </Button>
          <Button type="button" variant="ghost" onClick={onCancel} disabled={isPending}>
            Cancelar
          </Button>
        </div>
      </Card>
    </div>
  );
}
