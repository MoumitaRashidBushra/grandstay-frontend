import { useState, type FormEvent } from "react";
import { z } from "zod";
import type {
  CreateCategoryInput,
  RoomCategory,
  UpdateCategoryInput,
} from "../../services/roomCatalogService";

const pricePattern = /^(?:0|[1-9]\d*)(?:\.\d{1,2})?$/;

const detailsSchema = z.object({
  nightlyPrice: z
    .string()
    .trim()
    .regex(pricePattern, "Enter a price greater than 0")
    .refine((value) => Number(value) > 0, "Enter a price greater than 0"),
  capacity: z
    .string()
    .trim()
    .regex(/^\d+$/, "Capacity must be a whole number from 1 to 10")
    .refine((value) => {
      const capacity = Number(value);

      return capacity >= 1 && capacity <= 10;
    }, "Capacity must be a whole number from 1 to 10"),
  description: z
    .string()
    .trim()
    .max(1000, "Description must be 1000 characters or fewer"),
  facilities: z.string(),
});

const createSchema = detailsSchema.extend({
  name: z
    .string()
    .trim()
    .min(1, "Name is required")
    .max(40, "Name must be 40 characters or fewer"),
});

interface CategoryFormValues {
  name: string;
  nightlyPrice: string;
  capacity: string;
  description: string;
  facilities: string;
}

interface CategoryDialogProps {
  mode: "create" | "edit";
  category?: RoomCategory;
  isSubmitting: boolean;
  errorMessage: string | null;
  onClose: () => void;
  onCreate: (input: CreateCategoryInput) => void;
  onUpdate: (input: UpdateCategoryInput) => void;
}

function CategoryDialog({
  mode,
  category,
  isSubmitting,
  errorMessage,
  onClose,
  onCreate,
  onUpdate,
}: CategoryDialogProps) {
  const [values, setValues] = useState<CategoryFormValues>({
    name: category?.name ?? "",
    nightlyPrice: category ? priceInputValue(category.nightlyPrice) : "",
    capacity: category ? String(category.capacity) : "",
    description: category?.description ?? "",
    facilities: category?.facilities.join("\n") ?? "",
  });
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const updateField = (field: keyof CategoryFormValues, value: string) => {
    setValues((current) => ({ ...current, [field]: value }));
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFieldErrors({});

    const facilities = parseFacilities(values.facilities);
    const facilityError = facilitiesError(facilities);

    if (facilityError) {
      setFieldErrors({ facilities: facilityError });
      return;
    }

    if (mode === "create") {
      const parsed = createSchema.safeParse(values);

      if (!parsed.success) {
        setFieldErrors(flattenErrors(parsed.error));
        return;
      }

      onCreate({
        name: parsed.data.name,
        nightlyPrice: Number(parsed.data.nightlyPrice),
        capacity: Number(parsed.data.capacity),
        description: parsed.data.description,
        facilities,
      });
      return;
    }

    if (!category) {
      return;
    }

    const parsed = detailsSchema.safeParse(values);

    if (!parsed.success) {
      setFieldErrors(flattenErrors(parsed.error));
      return;
    }

    const input: UpdateCategoryInput = { categoryId: category.id };

    if (Number(parsed.data.nightlyPrice) !== Number(category.nightlyPrice)) {
      input.nightlyPrice = Number(parsed.data.nightlyPrice);
    }

    if (Number(parsed.data.capacity) !== category.capacity) {
      input.capacity = Number(parsed.data.capacity);
    }

    if (parsed.data.description !== category.description.trim()) {
      input.description = parsed.data.description;
    }

    if (!sameList(facilities, category.facilities)) {
      input.facilities = facilities;
    }

    if (Object.keys(input).length === 1) {
      setFieldErrors({ form: "Change a field before saving." });
      return;
    }

    onUpdate(input);
  };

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
        aria-labelledby="category-dialog-title"
        className="max-h-full w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-xl"
      >
        <h2
          id="category-dialog-title"
          className="text-xl font-semibold text-emerald-950"
        >
          {mode === "create" ? "Add category" : "Edit category"}
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          {mode === "create"
            ? "Set the nightly price, guest capacity, and highlights for a room type."
            : `Update ${category?.name ?? "this category"}. The name stays the same.`}
        </p>

        <form className="mt-5 space-y-4" onSubmit={submit}>
          {mode === "create" ? (
            <Field
              id="category-name"
              label="Category name"
              value={values.name}
              error={fieldErrors.name}
              onChange={(value) => updateField("name", value)}
            />
          ) : (
            <p className="text-sm text-slate-600">
              Category:{" "}
              <span className="font-medium text-emerald-950">
                {category?.name}
              </span>
            </p>
          )}

          <Field
            id="category-price"
            label="Price per night"
            value={values.nightlyPrice}
            error={fieldErrors.nightlyPrice}
            inputMode="decimal"
            onChange={(value) => updateField("nightlyPrice", value)}
          />
          <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-800">
            This price applies to new bookings only. Reservations already
            confirmed keep their original nightly rate.
          </p>
          <Field
            id="category-capacity"
            label="Guest capacity"
            value={values.capacity}
            error={fieldErrors.capacity}
            inputMode="numeric"
            onChange={(value) => updateField("capacity", value)}
          />
          <div>
            <label
              htmlFor="category-description"
              className="mb-2 block text-sm font-medium text-slate-700"
            >
              Description
            </label>
            <textarea
              id="category-description"
              value={values.description}
              rows={3}
              onChange={(event) =>
                updateField("description", event.target.value)
              }
              className="w-full rounded-xl border border-slate-200 px-3 py-3 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
            />
            {fieldErrors.description ? (
              <p className="mt-1 text-xs text-red-700">
                {fieldErrors.description}
              </p>
            ) : null}
          </div>
          <div>
            <label
              htmlFor="category-facilities"
              className="mb-2 block text-sm font-medium text-slate-700"
            >
              Room highlights
            </label>
            <textarea
              id="category-facilities"
              value={values.facilities}
              rows={3}
              placeholder="One highlight per line"
              onChange={(event) =>
                updateField("facilities", event.target.value)
              }
              className="w-full rounded-xl border border-slate-200 px-3 py-3 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
            />
            <p className="mt-1 text-xs text-slate-500">
              Separate highlights with a new line or a comma.
            </p>
            {fieldErrors.facilities ? (
              <p className="mt-1 text-xs text-red-700">
                {fieldErrors.facilities}
              </p>
            ) : null}
          </div>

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
              disabled={isSubmitting}
              className="rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-emerald-800 disabled:opacity-60"
            >
              {isSubmitting
                ? "Saving..."
                : mode === "create"
                  ? "Create category"
                  : "Save changes"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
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
  inputMode?: "decimal" | "numeric" | "text";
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

function priceInputValue(value: string | number): string {
  const amount = Number(value);

  if (!Number.isFinite(amount)) {
    return "";
  }

  return amount.toFixed(2);
}

function parseFacilities(value: string): string[] {
  return value
    .split(/[\n,]/)
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
}

function facilitiesError(facilities: string[]): string | null {
  if (facilities.length > 30) {
    return "List up to 30 highlights";
  }

  if (facilities.some((item) => item.length > 100)) {
    return "Each highlight must be 100 characters or fewer";
  }

  return null;
}

function sameList(left: string[], right: string[]): boolean {
  return (
    left.length === right.length &&
    left.every((item, index) => item === right[index])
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

export default CategoryDialog;
