import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Swal from "sweetalert2";
import type { LucideIcon } from "lucide-react";
import {
  BedDouble,
  CheckCircle2,
  CircleDollarSign,
  Filter,
  Hotel,
  Plus,
  Search,
  Sparkles,
  Users,
} from "lucide-react";
import { useState } from "react";
import CategoryDialog from "../../components/admin/CategoryDialog";
import FilterPanel from "../../components/FilterPanel";
import PageHeader from "../../components/PageHeader";
import type {
  CreateCategoryInput,
  HotelRoom,
  RoomCategory,
  UpdateCategoryInput,
} from "../../services/roomCatalogService";
import {
  catalogErrorMessage,
  createCategory,
  deleteCategory,
  formatTaka,
  listCategories,
  listRooms,
  updateCategory,
} from "../../services/roomCatalogService";

const categoryStyles: Record<
  string,
  { code: string; icon: LucideIcon; color: string; accent: string }
> = {
  Standard: {
    code: "STD",
    icon: BedDouble,
    color: "bg-sky-50 text-sky-700",
    accent: "bg-sky-500",
  },
  Deluxe: {
    code: "DLX",
    icon: Hotel,
    color: "bg-emerald-50 text-emerald-700",
    accent: "bg-emerald-500",
  },
  Suite: {
    code: "STE",
    icon: Sparkles,
    color: "bg-violet-50 text-violet-700",
    accent: "bg-violet-500",
  },
};

type DialogState =
  { mode: "create" } | { mode: "edit"; category: RoomCategory } | null;

function styleFor(name: string) {
  return (
    categoryStyles[name] ?? {
      code: name.slice(0, 3).toUpperCase(),
      icon: BedDouble,
      color: "bg-slate-100 text-slate-700",
      accent: "bg-slate-400",
    }
  );
}

function CategoriesPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");
  const [dialog, setDialog] = useState<DialogState>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const categoriesQuery = useQuery({
    queryKey: ["room-categories"],
    queryFn: listCategories,
  });
  const roomsQuery = useQuery({
    queryKey: ["admin-rooms"],
    queryFn: listRooms,
  });

  const categories = categoriesQuery.data ?? [];
  const rooms = roomsQuery.data;

  const refreshCatalog = async () => {
    await queryClient.invalidateQueries({ queryKey: ["room-categories"] });
    await queryClient.invalidateQueries({ queryKey: ["admin-rooms"] });
  };

  const createMutation = useMutation({
    mutationFn: (input: CreateCategoryInput) => createCategory(input),
    onSuccess: async () => {
      await refreshCatalog();
      setDialog(null);
      setFormError(null);
    },
    onError: (error: unknown) => {
      setFormError(catalogErrorMessage(error, "Could not add this category."));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => deleteCategory(id),
    onSuccess: async (_result, id) => {
      if (selectedCategory === String(id)) {
        setSelectedCategory("");
      }
      await refreshCatalog();
      setDeletingId(null);
      setFormError(null);
    },
    onError: (error: unknown) => {
      setDeletingId(null);
      setFormError(
        catalogErrorMessage(error, "Could not delete this category."),
      );
    },
  });

  const updateMutation = useMutation({
    mutationFn: (input: UpdateCategoryInput) => updateCategory(input),
    onSuccess: async () => {
      await refreshCatalog();
      setDialog(null);
      setFormError(null);
    },
    onError: (error: unknown) => {
      setFormError(
        catalogErrorMessage(error, "Could not update this category."),
      );
    },
  });

  const filteredCategories = categories.filter((category) => {
    const matchesSearch = category.name
      .toLowerCase()
      .includes(search.toLowerCase());
    const matchesCategory =
      selectedCategory === "" || String(category.id) === selectedCategory;

    return matchesSearch && matchesCategory;
  });

  const clearFilters = () => {
    setSearch("");
    setSelectedCategory("");
  };

  const openEdit = (category: RoomCategory) => {
    setFormError(null);
    setDialog({ mode: "edit", category });
  };

  const removeCategory = async (category: RoomCategory) => {
    if (categoryHasBookedRoom(rooms, category.id) !== false) {
      return;
    }

    const assigned = assignedRoomCount(rooms, category.id);
    const detail =
      assigned !== null && assigned > 0
        ? `This removes ${category.name} and its ${assigned} unbooked room${assigned === 1 ? "" : "s"}.`
        : `This removes ${category.name}.`;

    const result = await Swal.fire({
      title: `Delete ${category.name}?`,
      text: detail,
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "Confirm",
      cancelButtonText: "No",
      confirmButtonColor: "#dc2626",
      cancelButtonColor: "#64748b",
      reverseButtons: true,
      focusCancel: true,
    });

    if (!result.isConfirmed) {
      return;
    }

    setFormError(null);
    setDeletingId(category.id);
    deleteMutation.mutate(category.id);
  };

  const summaryItems = [
    {
      label: "Total Categories",
      value: categoriesQuery.data ? String(categories.length) : "—",
      icon: Hotel,
      color: "text-emerald-700",
      background: "bg-emerald-50",
    },
    {
      label: "Total Rooms",
      value: rooms ? String(rooms.length) : "—",
      icon: BedDouble,
      color: "text-blue-700",
      background: "bg-blue-50",
    },
    {
      label: "Average Capacity",
      value: categoriesQuery.data ? averageCapacity(categories) : "—",
      icon: Users,
      color: "text-violet-700",
      background: "bg-violet-50",
    },
    {
      label: "Starting Price",
      value: categoriesQuery.data ? startingPrice(categories) : "—",
      icon: CircleDollarSign,
      color: "text-amber-700",
      background: "bg-amber-50",
    },
  ];

  const isSubmitting = createMutation.isPending || updateMutation.isPending;

  return (
    <div className="mx-auto max-w-7xl space-y-7">
      <PageHeader
        eyebrow="Hotel Management"
        title="Room Categories"
        description="Manage room types, pricing, and guest capacity."
        action={
          <button
            type="button"
            onClick={() => {
              setFormError(null);
              setDialog({ mode: "create" });
            }}
            className="flex items-center gap-2 self-start rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-emerald-950 shadow-sm transition hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 sm:self-auto"
          >
            <Plus size={18} className="text-emerald-700" />
            Add Category
          </button>
        }
      />

      {categoriesQuery.isError ? (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          <p>
            {catalogErrorMessage(
              categoriesQuery.error,
              "Could not load categories.",
            )}
          </p>
          <button
            type="button"
            onClick={() => void categoriesQuery.refetch()}
            className="mt-2 font-medium underline"
          >
            Try again
          </button>
        </div>
      ) : null}

      {formError && !dialog ? (
        <p
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {formError}
        </p>
      ) : null}

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {summaryItems.map((item) => {
          const Icon = item.icon;

          return (
            <div
              key={item.label}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div className="flex items-center justify-between">
                <p className="text-sm text-slate-500">{item.label}</p>

                <div className={`rounded-xl p-2.5 ${item.background}`}>
                  <Icon size={19} className={item.color} />
                </div>
              </div>

              <p className="mt-4 text-2xl font-bold text-emerald-950">
                {item.value}
              </p>
            </div>
          );
        })}
      </section>

      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-emerald-950">
              Available Room Types
            </h2>

            <p className="mt-1 text-xs text-slate-500">
              Explore the room categories offered by GrandStay.
            </p>
          </div>

          <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700">
            {categoriesQuery.data
              ? `${categories.length} Categories`
              : "— Categories"}
          </span>
        </div>

        {categoriesQuery.isPending ? (
          <p
            role="status"
            className="rounded-2xl border border-slate-200 bg-white px-5 py-12 text-center text-sm text-slate-500 shadow-sm"
          >
            Loading room categories...
          </p>
        ) : categories.length === 0 ? (
          <p className="rounded-2xl border border-slate-200 bg-white px-5 py-12 text-center text-sm text-slate-500 shadow-sm">
            No categories yet. Add one to set pricing and guest capacity.
          </p>
        ) : (
          <div className="grid gap-5 lg:grid-cols-3">
            {categories.map((category) => {
              const appearance = styleFor(category.name);
              const Icon = appearance.icon;

              return (
                <div
                  key={category.id}
                  className="group overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition duration-200 hover:-translate-y-1 hover:shadow-md"
                >
                  <div className={`h-1.5 ${appearance.accent}`} />

                  <div className="p-5">
                    <div className="flex items-start justify-between">
                      <div className={`rounded-xl p-3 ${appearance.color}`}>
                        <Icon size={23} />
                      </div>

                      <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">
                        {appearance.code}
                      </span>
                    </div>

                    <h3 className="mt-5 text-xl font-semibold text-emerald-950">
                      {category.name}
                    </h3>

                    <p className="mt-2 min-h-10 text-sm leading-6 text-slate-500">
                      {category.description || "No description yet."}
                    </p>

                    <div className="mt-5 flex items-end justify-between border-b border-slate-100 pb-5">
                      <div>
                        <p className="text-xs text-slate-400">
                          Price per night
                        </p>

                        <p className="mt-1 text-2xl font-bold text-emerald-950">
                          {formatTaka(category.nightlyPrice)}
                        </p>
                      </div>

                      <div className="text-right">
                        <p className="text-xs text-slate-400">Guest capacity</p>

                        <p className="mt-1 flex items-center justify-end gap-1.5 text-sm font-semibold text-slate-700">
                          <Users size={16} />
                          {category.capacity} Guests
                        </p>
                      </div>
                    </div>

                    <div className="mt-5">
                      <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">
                        Room Highlights
                      </p>

                      {category.facilities.length > 0 ? (
                        <div className="flex flex-wrap gap-2">
                          {category.facilities.map((feature) => (
                            <span
                              key={feature}
                              className="flex items-center gap-1.5 rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs text-slate-600"
                            >
                              <CheckCircle2
                                size={13}
                                className="text-emerald-600"
                              />
                              {feature}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <p className="text-xs text-slate-400">
                          No highlights listed.
                        </p>
                      )}
                    </div>

                    <div className="mt-5 flex gap-2">
                      <button
                        type="button"
                        onClick={() => openEdit(category)}
                        className="flex-1 rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                      >
                        Edit Category
                      </button>
                      <DeleteCategoryButton
                        category={category}
                        locked={
                          categoryHasBookedRoom(rooms, category.id) !== false
                        }
                        title={
                          categoryHasBookedRoom(rooms, category.id)
                            ? "This category has a booked room, so it cannot be deleted."
                            : undefined
                        }
                        pending={deletingId === category.id}
                        onDelete={() => void removeCategory(category)}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <FilterPanel
        title="Find Categories"
        description="Search and filter room categories."
        icon={Filter}
        onClear={clearFilters}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="category-search"
              className="mb-2 block text-sm font-medium text-slate-700"
            >
              Search Category
            </label>

            <div className="relative">
              <Search
                size={18}
                className="absolute top-1/2 left-3 -translate-y-1/2 text-slate-400"
              />

              <input
                id="category-search"
                type="text"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search by category name..."
                className="w-full rounded-xl border border-slate-200 py-3 pr-4 pl-10 text-sm outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="category-filter"
              className="mb-2 block text-sm font-medium text-slate-700"
            >
              Category Type
            </label>

            <select
              id="category-filter"
              value={selectedCategory}
              onChange={(event) => setSelectedCategory(event.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
            >
              <option value="">All Categories</option>

              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </FilterPanel>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-5 py-5 sm:px-6">
          <h2 className="font-semibold text-emerald-950">Category Overview</h2>

          <p className="mt-1 text-xs text-slate-500">
            View room category pricing and guest capacity.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-150 text-left text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500">
              <tr>
                <th className="px-5 py-4 font-semibold">Category</th>
                <th className="px-5 py-4 font-semibold">Code</th>
                <th className="px-5 py-4 font-semibold">Price / Night</th>
                <th className="px-5 py-4 font-semibold">Capacity</th>
                <th className="px-5 py-4 font-semibold">Assigned Rooms</th>
                <th className="px-5 py-4 font-semibold">Actions</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">
              {categoriesQuery.isPending ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-5 py-14 text-center text-sm text-slate-500"
                  >
                    Loading room categories...
                  </td>
                </tr>
              ) : filteredCategories.length > 0 ? (
                filteredCategories.map((category) => {
                  const assigned = rooms
                    ? rooms.filter((room) => room.categoryId === category.id)
                        .length
                    : null;

                  return (
                    <tr
                      key={category.id}
                      className="transition hover:bg-slate-50"
                    >
                      <td className="px-5 py-4 font-medium text-slate-800">
                        {category.name}
                      </td>

                      <td className="px-5 py-4 text-slate-500">
                        {styleFor(category.name).code}
                      </td>

                      <td className="px-5 py-4 font-semibold text-emerald-800">
                        {formatTaka(category.nightlyPrice)}
                      </td>

                      <td className="px-5 py-4 text-slate-600">
                        {category.capacity} Guests
                      </td>

                      <td className="px-5 py-4 text-slate-500">
                        {assigned === null ? "—" : assigned}
                      </td>

                      <td className="px-5 py-4">
                        <div className="flex gap-2">
                          <button
                            type="button"
                            aria-label={`Edit ${category.name}`}
                            onClick={() => openEdit(category)}
                            className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                          >
                            Edit
                          </button>
                          <DeleteCategoryButton
                            category={category}
                            locked={
                              categoryHasBookedRoom(rooms, category.id) !==
                              false
                            }
                            title={
                              categoryHasBookedRoom(rooms, category.id)
                                ? "This category has a booked room, so it cannot be deleted."
                                : undefined
                            }
                            pending={deletingId === category.id}
                            compact
                            onDelete={() => void removeCategory(category)}
                          />
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={6} className="px-5 py-14 text-center">
                    <BedDouble size={30} className="mx-auto text-slate-300" />

                    <p className="mt-3 font-medium text-slate-700">
                      No categories found
                    </p>

                    <p className="mt-1 text-xs text-slate-400">
                      Try changing your search or filter.
                    </p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="border-t border-slate-100 px-5 py-3">
          <p className="text-xs text-slate-400">
            {categoriesQuery.isPending
              ? "Loading categories..."
              : `Showing ${filteredCategories.length} of ${categories.length} categories. Price changes apply to new bookings only.`}
          </p>
        </div>
      </section>

      {dialog ? (
        <CategoryDialog
          key={dialog.mode === "edit" ? dialog.category.id : "create"}
          mode={dialog.mode}
          category={dialog.mode === "edit" ? dialog.category : undefined}
          isSubmitting={isSubmitting}
          errorMessage={formError}
          onClose={() => {
            if (!isSubmitting) {
              setDialog(null);
              setFormError(null);
            }
          }}
          onCreate={(input) => {
            setFormError(null);
            createMutation.mutate(input);
          }}
          onUpdate={(input) => {
            setFormError(null);
            updateMutation.mutate(input);
          }}
        />
      ) : null}
    </div>
  );
}

function categoryHasBookedRoom(
  rooms: HotelRoom[] | undefined,
  categoryId: number,
): boolean | null {
  if (!rooms) {
    return null;
  }

  return rooms.some(
    (room) => room.categoryId === categoryId && room.bookingCount > 0,
  );
}

function assignedRoomCount(
  rooms: HotelRoom[] | undefined,
  categoryId: number,
): number | null {
  if (!rooms) {
    return null;
  }

  return rooms.filter((room) => room.categoryId === categoryId).length;
}

function DeleteCategoryButton({
  category,
  locked,
  title,
  pending,
  compact = false,
  onDelete,
}: {
  category: RoomCategory;
  locked: boolean;
  title?: string;
  pending: boolean;
  compact?: boolean;
  onDelete: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={`Delete ${category.name}`}
      disabled={locked || pending}
      title={title}
      onClick={onDelete}
      className={
        compact
          ? "rounded-lg bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
          : "rounded-xl bg-red-600 px-3 py-2.5 text-sm font-medium text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
      }
    >
      {pending ? "Deleting..." : "Delete"}
    </button>
  );
}

function averageCapacity(categories: RoomCategory[]): string {
  if (categories.length === 0) {
    return "—";
  }

  const average =
    categories.reduce((sum, category) => sum + category.capacity, 0) /
    categories.length;

  return Number.isInteger(average) ? String(average) : average.toFixed(1);
}

function startingPrice(categories: RoomCategory[]): string {
  if (categories.length === 0) {
    return "—";
  }

  const lowest = Math.min(
    ...categories.map((category) => Number(category.nightlyPrice)),
  );

  return formatTaka(lowest);
}

export default CategoriesPage;
