import { Pencil, Plus, Search, Skull, Trash2, Upload, X } from "lucide";
import { Icon } from "../components/ui/Icon";
import { normalizeSearch } from "../lib/text";
import { useState } from "react";
import { useParams } from "react-router-dom";
import { useForm, useFieldArray, type FieldErrors } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  createEnemySchema,
  importEnemyMdSchema,
  importEnemySchema,
  type CreateEnemyInput,
  type EnemyFull,
  type ImportEnemyInput,
  type ImportEnemyMdInput,
} from "@dnd-manager/shared";
import { useGroupDetail } from "../features/groups/hooks";
import {
  useCreateEnemy,
  useDeleteEnemy,
  useEnemies,
  useEnemyImages,
  useImportEnemy,
  useImportEnemyMd,
  useUpdateEnemy,
  useUploadEnemyImage,
  useDeleteEnemyImage,
} from "../features/enemies/hooks";
import { PortraitCircle } from "../components/character/PortraitCircle";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { TextField } from "../components/ui/TextField";
import { FileDropUpload } from "../components/ui/FileDropUpload";
import { EmptyState } from "../components/ui/EmptyState";
import { ChapterHeading } from "../components/ui/ChapterHeading";
import { ConfirmPanel } from "../components/ui/ConfirmPanel";
import { SkeletonPage } from "../components/ui/Skeleton";
import { toErrorMessage, useToast } from "../components/ui/Toast";
import { MorphIcon } from "morphicons/react";

const EMPTY_ENEMY: CreateEnemyInput = {
  name: "",
  maxHp: 1,
  armorClass: undefined,
  initiativeBonus: 0,
  quickAttacks: [],
};

// Un campo vacío es "sin valor" (null, que también lo borra al editar), no NaN.
function toOptionalNumber(value: string | number | null | undefined): number | null {
  return value == null || value === "" ? null : Number(value);
}

/** El daño es opcional: vacío se guarda como null. */
function toOptionalFormula(value: string | null | undefined): string | null {
  return value?.trim() || null;
}

export function GroupEnemiesPage() {
  const { id } = useParams<{ id: string }>();
  const groupId = id!;
  const { data: group, isLoading: loadingGroup, isError: groupError } = useGroupDetail(groupId);
  const { data: enemies, isLoading: loadingEnemies, isError: enemiesError } = useEnemies(groupId);
  const [query, setQuery] = useState("");
  const [creating, setCreating] = useState(false);
  const [importing, setImporting] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Con datos en caché, un refresco fallido no debe tapar la página ni sus formularios.
  if ((groupError && !group) || (enemiesError && !enemies))
    return (
      <div className="page">
        <EmptyState title="No se han podido cargar los enemigos." />
      </div>
    );

  if (loadingGroup || loadingEnemies || !group || !enemies) {
    return (
      <div className="page page-narrow">
        <SkeletonPage rows={4} />
      </div>
    );
  }

  const isMaster = group.role === "MASTER";
  const filtered = enemies.filter(({ enemy }) =>
    normalizeSearch(enemy.name).includes(normalizeSearch(query.trim())),
  );

  return (
    <div className="page page-narrow">
      <ChapterHeading
        action={
          isMaster ? (
            <div className="flex flex-wrap gap-2">
              <Button
                variant={creating ? "secondary" : "primary"}
                onClick={() => {
                  setImporting(false);
                  setCreating((v) => !v);
                }}
              >
                {!creating && <Icon icon={Plus} size={16} />}
                {creating ? "Cancelar" : "Crear enemigo"}
              </Button>
              <Button
                variant="ghost"
                onClick={() => {
                  setCreating(false);
                  setImporting((v) => !v);
                }}
              >
                {!importing && <Icon icon={Upload} size={16} />}
                {importing ? "Cancelar" : "Importar .md"}
              </Button>
            </div>
          ) : undefined
        }
      >
        Enemigos <span className="section-count">{enemies.length}</span>
      </ChapterHeading>

      {creating && <QuickCreateForm groupId={groupId} onDone={() => setCreating(false)} />}
      {importing && <ImportEnemyForm groupId={groupId} onDone={() => setImporting(false)} />}

      {enemies.length > 0 && (
        <div className="relative mb-5 max-w-sm">
          <Icon
            icon={Search}
            className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-ink-muted"
          />
          <TextField
            type="search"
            label="Buscar enemigo"
            hideLabel
            className="pl-10"
            placeholder="Buscar enemigo"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      )}
      {enemies.length === 0 ? (
        <EmptyState
          icon={Skull}
          title="Aún no hay enemigos en este grupo."
          description={
            isMaster
              ? "Crea un enemigo o importa una ficha de Foundry para preparar el próximo combate."
              : undefined
          }
        />
      ) : filtered.length === 0 ? (
        <EmptyState title="No hay enemigos que coincidan con la búsqueda." />
      ) : (
        <ul className="space-y-3">
          {filtered.map((item) => {
            const { id: enemyId, name, portraitUrl } = item.enemy;
            return (
              <li key={enemyId} className="panel p-4">
                <div className="flex flex-wrap items-center gap-3">
                  <PortraitCircle url={portraitUrl} name={name} size={48} />
                  <div className="min-w-0 flex-1">
                    <p className="font-display text-lg font-semibold leading-snug text-ink [overflow-wrap:anywhere]">
                      {name}
                    </p>
                    {item.access === "FULL" && (
                      <p className="mt-1 flex flex-wrap gap-x-3 text-xs text-ink-muted sm:text-sm">
                        <span>PG {item.enemy.maxHp}</span>
                        <span>CA {item.enemy.armorClass ?? "—"}</span>
                        <span>
                          Iniciativa {item.enemy.initiativeBonus >= 0 ? "+" : ""}
                          {item.enemy.initiativeBonus}
                        </span>
                      </p>
                    )}
                  </div>
                  {isMaster && item.access === "FULL" && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        className="icon-btn"
                        title="Editar enemigo"
                        aria-label={`Editar a ${name}`}
                        aria-expanded={editingId === enemyId}
                        onClick={() => {
                          setDeletingId(null);
                          setEditingId(editingId === enemyId ? null : enemyId);
                        }}
                      >
                        {editingId === enemyId ? (
                          <Icon icon={X} size={16} />
                        ) : (
                          <Icon icon={Pencil} size={17} />
                        )}
                      </button>
                      <button
                        type="button"
                        className="icon-btn hover:text-danger"
                        title="Borrar enemigo"
                        aria-label={`Borrar a ${name}`}
                        aria-expanded={deletingId === enemyId}
                        onClick={() => {
                          setEditingId(null);
                          setDeletingId(deletingId === enemyId ? null : enemyId);
                        }}
                      >
                        <Icon icon={Trash2} size={17} />
                      </button>
                    </div>
                  )}
                </div>
                {editingId === enemyId && item.access === "FULL" && (
                  <EditEnemyPanel
                    groupId={groupId}
                    enemy={item.enemy}
                    onDone={() => setEditingId(null)}
                  />
                )}
                {deletingId === enemyId && (
                  <DeleteEnemyConfirm
                    groupId={groupId}
                    enemyId={enemyId}
                    enemyName={name}
                    onDone={() => setDeletingId(null)}
                  />
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function QuickAttackFields({
  register,
  errors,
  fields,
  append,
  remove,
}: {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  register: any;
  errors: FieldErrors<CreateEnemyInput>["quickAttacks"];
  fields: { id: string }[];
  append: (v: { name: string; attackFormula: string; damageFormula: string | null }) => void;
  remove: (index: number) => void;
}) {
  return (
    <div className="mb-4">
      <p className="mb-1 text-sm text-ink-muted">Ataques</p>
      <div className="space-y-2">
        {fields.map((field, index) => {
          const error = errors?.[index];
          const messages = [error?.name, error?.attackFormula, error?.damageFormula].flatMap(
            (e) => e?.message ?? [],
          );
          const errorId = `${field.id}-error`;
          const describedBy = messages.length > 0 ? errorId : undefined;
          return (
            <div key={field.id}>
              <div className="flex flex-wrap items-end gap-2">
                <TextField
                  label="Nombre"
                  hideLabel
                  placeholder="Nombre"
                  wrapperClassName="mb-0 flex-1 min-w-[8rem]"
                  aria-invalid={!!error?.name}
                  aria-describedby={describedBy}
                  {...register(`quickAttacks.${index}.name` as const)}
                />
                <TextField
                  label="Ataque"
                  hideLabel
                  placeholder="1d20+4"
                  wrapperClassName="mb-0 w-24"
                  aria-invalid={!!error?.attackFormula}
                  aria-describedby={describedBy}
                  {...register(`quickAttacks.${index}.attackFormula` as const)}
                />
                <TextField
                  label="Daño (opcional)"
                  hideLabel
                  placeholder="1d8+2"
                  wrapperClassName="mb-0 w-24"
                  aria-invalid={!!error?.damageFormula}
                  aria-describedby={describedBy}
                  {...register(`quickAttacks.${index}.damageFormula` as const, {
                    setValueAs: toOptionalFormula,
                  })}
                />
                <Button variant="danger" aria-label="Quitar ataque" onClick={() => remove(index)}>
                  <Icon icon={X} size={14} />
                </Button>
              </div>
              {messages.length > 0 && (
                <p id={errorId} className="mt-1 text-sm text-danger">
                  {[...new Set(messages)].join(". ")}
                </p>
              )}
            </div>
          );
        })}
      </div>
      <Button
        variant="ghost"
        className="mt-2"
        onClick={() => append({ name: "", attackFormula: "1d20", damageFormula: null })}
      >
        + Añadir ataque
      </Button>
    </div>
  );
}

function QuickCreateForm({ groupId, onDone }: { groupId: string; onDone: () => void }) {
  const createEnemy = useCreateEnemy(groupId);
  const toast = useToast();
  const {
    register,
    handleSubmit,
    control,
    formState: { errors },
  } = useForm<CreateEnemyInput>({
    resolver: zodResolver(createEnemySchema),
    defaultValues: EMPTY_ENEMY,
  });
  const { fields, append, remove } = useFieldArray({ control, name: "quickAttacks" });

  function onSubmit(values: CreateEnemyInput) {
    createEnemy.mutate(values, {
      onSuccess: () => {
        toast.success("Enemigo creado.");
        onDone();
      },
      onError: (err) => toast.error(toErrorMessage(err, "No se pudo crear el enemigo.")),
    });
  }

  return (
    <Card as="form" onSubmit={handleSubmit(onSubmit)} noValidate className="mb-4">
      <TextField label="Nombre" error={errors.name?.message} {...register("name")} />
      <div className="grid grid-cols-3 gap-3">
        <TextField
          label="PG máximos"
          type="number"
          error={errors.maxHp?.message}
          {...register("maxHp", { valueAsNumber: true })}
        />
        <TextField
          label="CA"
          type="number"
          error={errors.armorClass?.message}
          {...register("armorClass", { setValueAs: toOptionalNumber })}
        />
        <TextField
          label="Bono iniciativa"
          type="number"
          error={errors.initiativeBonus?.message}
          {...register("initiativeBonus", { valueAsNumber: true })}
        />
      </div>
      <QuickAttackFields
        register={register}
        errors={errors.quickAttacks}
        fields={fields}
        append={append}
        remove={remove}
      />
      <Button type="submit" isLoading={createEnemy.isPending} loadingText="Creando...">
        Crear
      </Button>
    </Card>
  );
}

function ImportEnemyForm({ groupId, onDone }: { groupId: string; onDone: () => void }) {
  const importEnemy = useImportEnemy(groupId);
  const toast = useToast();
  const {
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<ImportEnemyInput>({
    resolver: zodResolver(importEnemySchema),
    defaultValues: { md: "" },
  });

  function onSubmit(values: ImportEnemyInput) {
    importEnemy.mutate(values, {
      onSuccess: () => {
        toast.success("Enemigo importado.");
        onDone();
      },
      onError: (err) => toast.error(toErrorMessage(err, "No se pudo importar el enemigo.")),
    });
  }

  return (
    <Card as="form" onSubmit={handleSubmit(onSubmit)} noValidate className="mb-4">
      <FileDropUpload
        label="Ficha (export .md de Foundry)"
        error={errors.md?.message}
        onFileLoaded={(text) => setValue("md", text, { shouldValidate: true })}
      />
      <Button type="submit" isLoading={importEnemy.isPending} loadingText="Importando...">
        Importar
      </Button>
    </Card>
  );
}

function EditEnemyPanel({
  groupId,
  enemy,
  onDone,
}: {
  groupId: string;
  enemy: EnemyFull;
  onDone: () => void;
}) {
  const updateEnemy = useUpdateEnemy(groupId, enemy.id);
  const importMd = useImportEnemyMd(groupId, enemy.id);
  const { data: images } = useEnemyImages(groupId, enemy.id);
  const uploadImage = useUploadEnemyImage(groupId, enemy.id);
  const deleteImage = useDeleteEnemyImage(groupId, enemy.id);
  const toast = useToast();
  const {
    register,
    handleSubmit,
    control,
    formState: { errors },
  } = useForm<CreateEnemyInput>({
    resolver: zodResolver(createEnemySchema),
    defaultValues: {
      name: enemy.name,
      maxHp: enemy.maxHp,
      armorClass: enemy.armorClass ?? undefined,
      initiativeBonus: enemy.initiativeBonus,
      quickAttacks: enemy.quickAttacks ?? [],
    },
  });
  const { fields, append, remove } = useFieldArray({ control, name: "quickAttacks" });
  const {
    handleSubmit: handleSubmitMd,
    setValue: setMdValue,
    formState: { errors: mdErrors },
  } = useForm<ImportEnemyMdInput>({
    resolver: zodResolver(importEnemyMdSchema),
    defaultValues: { md: "" },
  });

  function onSubmit(values: CreateEnemyInput) {
    updateEnemy.mutate(values, {
      onSuccess: () => toast.success("Enemigo actualizado."),
      onError: (err) => toast.error(toErrorMessage(err, "No se pudo actualizar el enemigo.")),
    });
  }

  function onSubmitMd(values: ImportEnemyMdInput) {
    importMd.mutate(values, {
      onSuccess: () => toast.success("Enemigo actualizado desde el .md."),
      onError: (err) => toast.error(toErrorMessage(err, "No se pudo actualizar el enemigo.")),
    });
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    uploadImage.mutate(file, {
      onError: (err) => toast.error(toErrorMessage(err, "No se pudo subir la imagen.")),
    });
    e.target.value = "";
  }

  return (
    <div className="mt-3 space-y-4 border-t border-rule pt-3">
      <div>
        <p className="mb-1 text-sm text-ink-muted">Imágenes</p>
        <div className="flex flex-wrap items-center gap-2">
          {images?.map((img) => (
            <div key={img.id} className="relative">
              <img src={img.url} alt="" className="h-14 w-14 rounded-sm object-cover" />
              <button
                type="button"
                onClick={() => deleteImage.mutate(img.id)}
                aria-label="Borrar imagen"
                className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-accent text-on-accent"
              >
                <Icon icon={X} size={12} />
              </button>
            </div>
          ))}
          <label className="flex h-14 w-14 cursor-pointer items-center justify-center rounded-sm border border-dashed border-rule-strong text-ink-muted hover:bg-layer">
            <MorphIcon icon={Plus} size={18} />
            <input type="file" accept="image/*" className="hidden" onChange={handleFileChange} />
          </label>
        </div>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <TextField label="Nombre" error={errors.name?.message} {...register("name")} />
        <div className="grid grid-cols-3 gap-3">
          <TextField
            label="PG máximos"
            type="number"
            error={errors.maxHp?.message}
            {...register("maxHp", { valueAsNumber: true })}
          />
          <TextField
            label="CA"
            type="number"
            error={errors.armorClass?.message}
            {...register("armorClass", { setValueAs: toOptionalNumber })}
          />
          <TextField
            label="Bono iniciativa"
            type="number"
            error={errors.initiativeBonus?.message}
            {...register("initiativeBonus", { valueAsNumber: true })}
          />
        </div>
        <QuickAttackFields
          register={register}
          errors={errors.quickAttacks}
          fields={fields}
          append={append}
          remove={remove}
        />
        <Button type="submit" isLoading={updateEnemy.isPending} loadingText="Guardando...">
          Guardar cambios
        </Button>
      </form>

      <form onSubmit={handleSubmitMd(onSubmitMd)} noValidate className="border-t border-rule pt-3">
        <FileDropUpload
          label="Actualizar desde .md"
          error={mdErrors.md?.message}
          onFileLoaded={(text) => setMdValue("md", text, { shouldValidate: true })}
        />
        <Button type="submit" isLoading={importMd.isPending} loadingText="Actualizando...">
          Actualizar desde .md
        </Button>
      </form>

      <Button variant="ghost" onClick={onDone}>
        Cerrar
      </Button>
    </div>
  );
}

function DeleteEnemyConfirm({
  groupId,
  enemyId,
  enemyName,
  onDone,
}: {
  groupId: string;
  enemyId: string;
  enemyName: string;
  onDone: () => void;
}) {
  const deleteEnemy = useDeleteEnemy(groupId);
  const toast = useToast();

  function handleConfirm() {
    deleteEnemy.mutate(enemyId, {
      onSuccess: () => {
        toast.success(`${enemyName} borrado.`);
        onDone();
      },
      onError: (err) => toast.error(toErrorMessage(err, "No se pudo borrar el enemigo.")),
    });
  }

  return (
    <ConfirmPanel
      message={`Esto borra a ${enemyName} por completo, junto con sus imágenes. No se puede deshacer.`}
      confirmLabel="Confirmar borrado"
      loadingText="Borrando..."
      isLoading={deleteEnemy.isPending}
      onConfirm={handleConfirm}
      onCancel={onDone}
    />
  );
}
