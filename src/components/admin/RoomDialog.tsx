import { useState, type FormEvent } from "react";
import { z } from "zod";
import type {
  CreateRoomInput,
  HotelRoom,
  RoomCategory,
  RoomDraft,
  RoomStatus,
} from "../../services/roomCatalogService";

const roomFields = {
  number: z
    .string()
    .trim()
    .min(1, "Room number is required")
    .max(10, "Room number must be 10 characters or fewer"),
  categoryId: z.string().regex(/^[1-9]\d*$/, "Choose a category"),
  floor: z
    .string()
    .trim()
    .regex(/^\d+$/, "Enter a floor number")
    .refine(
      (value) => Number(value) <= 32767,
      "Enter a floor number up to 32767",
    ),
  statusNote: z
    .string()
    .trim()
    .max(255, "Note must be 255 characters or fewer"),
};

const createSchema = z.object({
  number: roomFields.number,
  categoryId: roomFields.categoryId,
  floor: roomFields.floor,
});

const editSchema = createSchema.extend({
  status: z.enum(["AVAILABLE", "MAINTENANCE", "RETIRED"]),
  statusNote: roomFields.statusNote,
});

interface RoomFormValues {
  number: string;
  categoryId: string;
  floor: string;
  status: RoomStatus;
  statusNote: string;
}

interface RoomDialogProps {
  mode: "create" | "edit";
  room?: HotelRoom;
  categories: RoomCategory[];
  isSubmitting: boolean;
  errorMessage: string | null;
  onClose: () => void;
  onCreate: (input: CreateRoomInput) => void;
  onUpdate: (input: RoomDraft) => void;
}

function RoomDialog({
  mode,
  room,
  categories,
  isSubmitting,
  errorMessage,
  onClose,
  onCreate,
  onUpdate,
}: RoomDialogProps) {
  const categoryLocked = (room?.bookingCount ?? 0) > 0;
  const [values, setValues] = useState<RoomFormValues>({
    number: room?.number ?? "",
    categoryId: String(room?.categoryId ?? categories[0]?.id ?? ""),
    floor: room ? String(room.floor) : "",
    status: room?.status ?? "AVAILABLE",
    statusNote: room?.statusNote ?? "",
  });
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const resolvedCategoryId =
    values.categoryId || (categories[0] ? String(categories[0].id) : "");

  const updateField = <K extends keyof RoomFormValues>(
    field: K,
    value: RoomFormValues[K],
  ) => {
    setValues((current) => ({ ...current, [field]: value }));
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFieldErrors({});

    if (mode === "create") {
      const parsed = createSchema.safeParse({
        ...values,
        categoryId: resolvedCategoryId,
      });

      if (!parsed.success) {
        setFieldErrors(flattenErrors(parsed.error));
        return;
      }

      onCreate({
        number: parsed.data.number,
        categoryId: Number(parsed.data.categoryId),
        floor: Number(parsed.data.floor),
      });
      return;
    }

    if (!room) {
      return;
    }

    const parsed = editSchema.safeParse({
      ...values,
      categoryId: resolvedCategoryId,
    });

    if (!parsed.success) {
      setFieldErrors(flattenErrors(parsed.error));
      return;
    }

    const nextCategoryId = categoryLocked
      ? room.categoryId
      : Number(parsed.data.categoryId);
    const unchanged =
      parsed.data.number === room.number &&
      Number(parsed.data.floor) === room.floor &&
      nextCategoryId === room.categoryId &&
      parsed.data.status === room.status;

    if (unchanged) {
      setFieldErrors({ form: "Change a field before saving." });
      return;
    }

    onUpdate({
      number: parsed.data.number,
      categoryId: nextCategoryId,
      floor: Number(parsed.data.floor),
      status: parsed.data.status,
      statusNote: parsed.data.statusNote,
    });
  };

  const statusChoices = room ? nextStatuses(room.status) : [];

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-emerald-950/40 px-4 py-8"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !isSubmitting) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="room-dialog-title"
        className="max-h-full w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-xl"
      >
        <h2
          id="room-dialog-title"
          className="text-xl font-semibold text-emerald-950"
        >
          {mode === "create" ? "Add room" : "Edit room"}
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          {mode === "create"
            ? "Give the room a number, floor, and category. New rooms start as available."
            : `Update room ${room?.number ?? ""}.`}
        </p>

        <form className="mt-5 space-y-4" onSubmit={submit}>
          <Field
            id="room-number"
            label="Room number"
            value={values.number}
            error={fieldErrors.number}
            onChange={(value) => updateField("number", value)}
          />
          <Field
            id="room-floor"
            label="Floor"
            value={values.floor}
            error={fieldErrors.floor}
            inputMode="numeric"
            onChange={(value) => updateField("floor", value)}
          />
          <div>
            <label
              htmlFor="room-dialog-category"
              className="mb-2 block text-sm font-medium text-slate-700"
            >
              Category
            </label>
            <select
              id="room-dialog-category"
              value={resolvedCategoryId}
              disabled={categoryLocked || categories.length === 0}
              onChange={(event) =>
                updateField("categoryId", event.target.value)
              }
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100 disabled:bg-slate-50"
            >
              {categories.length === 0 ? (
                <option value="">No categories yet</option>
              ) : (
                categories.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))
              )}
            </select>
            {categoryLocked ? (
              <p className="mt-1 text-xs text-slate-500">
                This room has bookings, so its category cannot change.
              </p>
            ) : null}
            {fieldErrors.categoryId ? (
              <p className="mt-1 text-xs text-red-700">
                {fieldErrors.categoryId}
              </p>
            ) : null}
          </div>

          {mode === "edit" && room ? (
            <div>
              <label
                htmlFor="room-dialog-status"
                className="mb-2 block text-sm font-medium text-slate-700"
              >
                Status
              </label>
              <select
                id="room-dialog-status"
                value={values.status}
                disabled={statusChoices.length < 2}
                onChange={(event) =>
                  updateField("status", event.target.value as RoomStatus)
                }
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100 disabled:bg-slate-50"
              >
                {statusChoices.map((item) => (
                  <option key={item} value={item}>
                    {item.replace("_", " ")}
                  </option>
                ))}
              </select>
              {values.status === "RETIRED" && room.status !== "RETIRED" ? (
                <p className="mt-1 text-xs text-amber-700">
                  A retired room cannot be made available again.
                </p>
              ) : null}
              {fieldErrors.status ? (
                <p className="mt-1 text-xs text-red-700">
                  {fieldErrors.status}
                </p>
              ) : null}
            </div>
          ) : null}

          {mode === "edit" && values.status !== "AVAILABLE" ? (
            <Field
              id="room-status-note"
              label="Status note"
              value={values.statusNote}
              error={fieldErrors.statusNote}
              onChange={(value) => updateField("statusNote", value)}
            />
          ) : null}

          {fieldErrors.form ? (
            <p role="alert" className="text-sm text-red-700">
              {fieldErrors.form}
            </p>
          ) : null}
          {errorMessage ? (
            <p role="alert" className="text-sm text-red-700">
              {errorMessage}
            </p>
          ) : null}

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-60"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={
                isSubmitting || (mode === "create" && categories.length === 0)
              }
              className="rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-emerald-800 disabled:opacity-60"
            >
              {isSubmitting
                ? "Saving..."
                : mode === "create"
                  ? "Create room"
                  : "Save changes"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function nextStatuses(current: RoomStatus): RoomStatus[] {
  if (current === "RETIRED") {
    return ["RETIRED"];
  }

  if (current === "AVAILABLE") {
    return ["AVAILABLE", "MAINTENANCE", "RETIRED"];
  }

  return ["MAINTENANCE", "AVAILABLE", "RETIRED"];
}

function Field({
  id,
  label,
  value,
  onChange,
  error,
  inputMode,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  inputMode?: "numeric" | "text";
}) {
  return (
    <div>
      <label
        htmlFor={id}
        className="mb-2 block text-sm font-medium text-slate-700"
      >
        {label}
      </label>
      <input
        id={id}
        type="text"
        inputMode={inputMode}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-xl border border-slate-200 px-3 py-3 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
      />
      {error ? <p className="mt-1 text-xs text-red-700">{error}</p> : null}
    </div>
  );
}

function flattenErrors(error: z.ZodError): Record<string, string> {
  const fields: Record<string, string> = {};

  for (const issue of error.issues) {
    const key = issue.path[0];

    if (typeof key === "string" && !fields[key]) {
      fields[key] = issue.message;
    }
  }

  return fields;
}

export default RoomDialog;
