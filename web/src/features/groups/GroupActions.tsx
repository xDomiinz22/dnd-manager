import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Plus, Ticket } from "lucide";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  createGroupSchema,
  joinGroupSchema,
  type CreateGroupInput,
  type JoinGroupInput,
  type GroupSummary,
} from "@dnd-manager/shared";
import { useCreateGroup, useJoinGroup } from "./hooks";
import { Dialog } from "../../components/ui/Dialog";
import { TextField } from "../../components/ui/TextField";
import { Button } from "../../components/ui/Button";
import { Icon } from "../../components/ui/Icon";
import { toErrorMessage, useToast } from "../../components/ui/Toast";

type Action = "create" | "join";
export function GroupActions() {
  const [action, setAction] = useState<Action | null>(null);
  return (
    <div className="group-actions flex flex-wrap gap-2 sm:gap-3">
      <Button onClick={() => setAction("create")}>
        <Icon icon={Plus} />
        Crear grupo
      </Button>
      <Button variant="secondary" onClick={() => setAction("join")}>
        <Icon icon={Ticket} />
        Unirse con código
      </Button>
      {action && <GroupDialog action={action} onDismiss={() => setAction(null)} />}
    </div>
  );
}

function GroupDialog({ action, onDismiss }: { action: Action; onDismiss: () => void }) {
  const creating = action === "create";
  const navigate = useNavigate();
  const toast = useToast();
  const createGroup = useCreateGroup();
  const joinGroup = useJoinGroup();
  const createForm = useForm<CreateGroupInput>({ resolver: zodResolver(createGroupSchema) });
  const joinForm = useForm<JoinGroupInput>({ resolver: zodResolver(joinGroupSchema) });
  const mutation = creating ? createGroup : joinGroup;
  function onSuccess(group: GroupSummary) {
    toast.success(creating ? `Has creado «${group.name}».` : `Te has unido a «${group.name}».`);
    navigate(`/groups/${group.id}`);
  }
  const submit = creating
    ? createForm.handleSubmit((input) => createGroup.mutate(input, { onSuccess }))
    : joinForm.handleSubmit((input) => joinGroup.mutate(input, { onSuccess }));

  return (
    <Dialog title={creating ? "Crear grupo" : "Unirse a un grupo"} onDismiss={onDismiss}>
      <form onSubmit={submit} noValidate>
        <p className="mb-5 text-sm leading-relaxed text-ink-muted">
          {creating
            ? "Serás el máster de este grupo. Podrás invitar a tu mesa en el siguiente paso."
            : "Introduce el código de invitación que te ha dado el máster."}
        </p>
        {creating ? (
          <TextField
            label="Nombre del grupo"
            placeholder="La compañía del alba"
            maxLength={100}
            error={createForm.formState.errors.name?.message}
            {...createForm.register("name")}
          />
        ) : (
          <TextField
            label="Código de invitación"
            placeholder="Código del grupo"
            maxLength={12}
            autoComplete="off"
            autoCapitalize="characters"
            className="font-mono tracking-widest"
            error={joinForm.formState.errors.inviteCode?.message}
            {...joinForm.register("inviteCode", {
              setValueAs: (value: string) => value.toUpperCase(),
              onChange: (event) => {
                event.target.value = event.target.value.toUpperCase();
              },
            })}
          />
        )}
        {mutation.error && (
          <p role="alert" className="mb-4 text-sm text-danger">
            {toErrorMessage(mutation.error, "No se pudo completar la solicitud.")}
          </p>
        )}
        <Button
          type="submit"
          className="mt-1 w-full"
          isLoading={mutation.isPending}
          loadingText={creating ? "Creando…" : "Uniéndote…"}
        >
          {creating ? "Crear grupo" : "Unirme al grupo"}
        </Button>
      </form>
    </Dialog>
  );
}
