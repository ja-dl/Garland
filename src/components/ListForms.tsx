"use client";

import { useActionState, useState, useTransition } from "react";
import type { FormState } from "@/app/actions/auth";
import { createList, deleteList, updateList } from "@/app/actions/library";
import { LIST_DESCRIPTION_MAX, LIST_NAME_MAX } from "@/lib/library-types";
import { FormMessage, dangerButton, inputClass, primaryButton, secondaryButton } from "./ui";

function ListFields({ name, description }: { name?: string; description?: string }) {
  return (
    <>
      <label className="block space-y-1">
        <span className="text-sm font-medium text-zinc-300">Name</span>
        <input name="name" required maxLength={LIST_NAME_MAX} defaultValue={name} className={inputClass} />
      </label>
      <label className="block space-y-1">
        <span className="text-sm font-medium text-zinc-300">
          Description <span className="text-zinc-500">(optional)</span>
        </span>
        <textarea
          name="description"
          rows={2}
          maxLength={LIST_DESCRIPTION_MAX}
          defaultValue={description}
          className={inputClass}
        />
      </label>
    </>
  );
}

/** "New list" button that expands into a form; goes to the list once created. */
export function NewListForm() {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState<FormState, FormData>(createList, {});

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className={primaryButton}>
        + New list
      </button>
    );
  }
  return (
    <form action={action} className="max-w-md space-y-3 rounded-xl border border-white/10 bg-zinc-900/60 p-4">
      <FormMessage error={state.error} />
      <ListFields name={state.values?.name} />
      <div className="flex gap-3">
        <button type="submit" disabled={pending} className={primaryButton}>
          {pending ? "Creating…" : "Create list"}
        </button>
        <button type="button" onClick={() => setOpen(false)} className={secondaryButton}>
          Cancel
        </button>
      </div>
    </form>
  );
}

export function EditListControls({
  listId,
  name,
  description,
}: {
  listId: number;
  name: string;
  description: string;
}) {
  const [mode, setMode] = useState<"view" | "edit" | "delete">("view");
  const [state, action, pending] = useActionState<FormState, FormData>(async (prev, formData) => {
    const result = await updateList(prev, formData);
    if (result.success) setMode("view");
    return result;
  }, {});
  const [deleting, startDelete] = useTransition();
  const [deleteError, setDeleteError] = useState<string | null>(null);

  if (mode === "edit") {
    return (
      <form action={action} className="max-w-md space-y-3 rounded-xl border border-white/10 bg-zinc-900/60 p-4">
        <input type="hidden" name="listId" value={listId} />
        <FormMessage error={state.error} />
        <ListFields name={name} description={description} />
        <div className="flex gap-3">
          <button type="submit" disabled={pending} className={primaryButton}>
            {pending ? "Saving…" : "Save"}
          </button>
          <button type="button" onClick={() => setMode("view")} className={secondaryButton}>
            Cancel
          </button>
        </div>
      </form>
    );
  }

  if (mode === "delete") {
    return (
      <div className="max-w-md space-y-3 rounded-xl border border-red-500/30 bg-red-500/5 p-4">
        <p className="text-sm text-red-200">
          Delete “{name}”? The movies stay in the rest of your library. This can’t be undone.
        </p>
        <FormMessage error={deleteError ?? undefined} />
        <div className="flex gap-3">
          <button
            type="button"
            disabled={deleting}
            onClick={() =>
              startDelete(async () => {
                const result = await deleteList(listId);
                if (!result.ok) setDeleteError(result.error);
              })
            }
            className={dangerButton}
          >
            {deleting ? "Deleting…" : "Delete list"}
          </button>
          <button type="button" onClick={() => setMode("view")} className={secondaryButton}>
            Cancel
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex gap-3">
      <button type="button" onClick={() => setMode("edit")} className={secondaryButton}>
        Edit
      </button>
      <button type="button" onClick={() => setMode("delete")} className={dangerButton}>
        Delete
      </button>
    </div>
  );
}
