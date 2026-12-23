import { useParams } from "react-router-dom";
import { JournalWorkspace } from "../components/journal/JournalWorkspace";
import { SkeletonPage } from "../components/ui/Skeleton";
import { useGroupDetail } from "../features/groups/hooks";
import {
  useCreateGroupPage,
  useDeleteGroupPage,
  useGroupJournal,
  useUpdateGroupPage,
} from "../features/journal/hooks";

export function GroupJournalPage() {
  const { id = "" } = useParams();
  const { data: group } = useGroupDetail(id);
  const { data: journal, error, isLoading } = useGroupJournal(id);
  const create = useCreateGroupPage(id);
  const update = useUpdateGroupPage(id);
  const remove = useDeleteGroupPage(id);

  return (
    <div className="page">
      {isLoading ? (
        <SkeletonPage />
      ) : (
        <JournalWorkspace
          title="Diario de grupo"
          root={`/groups/${id}/journal`}
          journal={journal}
          error={error}
          importGroupId={group?.role === "MASTER" ? id : undefined}
          create={create.mutateAsync}
          update={update.mutateAsync}
          remove={remove.mutateAsync}
          creating={create.isPending}
          saving={update.isPending}
          deleting={remove.isPending}
        />
      )}
    </div>
  );
}
