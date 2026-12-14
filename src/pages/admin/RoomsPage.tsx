import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Swal from "sweetalert2";
import type { LucideIcon } from "lucide-react";
import {
  BedDouble,
  Building2,
  CheckCircle2,
  Filter,
  Search,
  Wrench,
} from "lucide-react";
import { useState } from "react";
import RoomDialog from "../../components/admin/RoomDialog";
import FilterPanel from "../../components/FilterPanel";
import PageHeader from "../../components/PageHeader";
import type {
  CreateRoomInput,
  HotelRoom,
  RoomDraft,
  RoomStatus,
  UpdateRoomStatusResponse,
} from "../../services/roomCatalogService";
import {
  catalogErrorMessage,
  createRoom,
  deleteRoom,
  listCategories,
  listRooms,
  updateRoom,
  updateRoomStatus,
} from "../../services/roomCatalogService";

const roomStatuses = ["OCCUPIED", "AVAILABLE", "MAINTENANCE", "RETIRED"];
const roomsPerPage = 20;

const roomSummaryCards: {
  label: string;
  icon: LucideIcon;
  color: string;
}[] = [
  {
    label: "Total Rooms",
    icon: Building2,
    color: "bg-emerald-500",
  },
  {
    label: "Occupied Rooms",
    icon: BedDouble,
    color: "bg-blue-500",
  },
  {
    label: "Available Rooms",
    icon: CheckCircle2,
    color: "bg-emerald-500",
  },
  {
    label: "Maintenance",
    icon: Wrench,
    color: "bg-amber-500",
  },
];

type DialogState =
  { mode: "create" } | { mode: "edit"; room: HotelRoom } | null;

function RoomsPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [category, setCategory] = useState("");
  const [dialog, setDialog] = useState<DialogState>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [page, setPage] = useState(1);

  const roomsQuery = useQuery({
    queryKey: ["admin-rooms"],
    queryFn: listRooms,
  });
  const categoriesQuery = useQuery({
    queryKey: ["room-categories"],
    queryFn: listCategories,
  });

  const rooms = roomsQuery.data ?? [];
  const categories = categoriesQuery.data ?? [];

  const refreshRooms = async () => {
    await queryClient.invalidateQueries({ queryKey: ["admin-rooms"] });
    await queryClient.invalidateQueries({ queryKey: ["room-categories"] });
  };

  const deleteMutation = useMutation({
    mutationFn: (id: number) => deleteRoom(id),
    onSuccess: async () => {
      await refreshRooms();
      setDeletingId(null);
      setFormError(null);
    },
    onError: (error: unknown) => {
      setDeletingId(null);
      setFormError(catalogErrorMessage(error, "Could not delete this room."));
    },
  });

  const saveMutation = useMutation({
    mutationFn: async (
      input:
        | { mode: "create"; draft: CreateRoomInput }
        | { mode: "edit"; room: HotelRoom; draft: RoomDraft },
    ): Promise<UpdateRoomStatusResponse | null> => {
      if (input.mode === "create") {
        await createRoom(input.draft);
        return null;
      }

      const { room, draft } = input;
      const patch: {
        number?: string;
        categoryId?: number;
        floor?: number;
      } = {};

      if (draft.number !== room.number) {
        patch.number = draft.number;
      }

      if (draft.floor !== room.floor) {
        patch.floor = draft.floor;
      }

      if (draft.categoryId !== room.categoryId && room.bookingCount === 0) {
        patch.categoryId = draft.categoryId;
      }

      if (Object.keys(patch).length > 0) {
        await updateRoom(room.id, patch);
      }

      if (draft.status !== room.status) {
        const note = draft.statusNote.trim();
        const statusResult = await updateRoomStatus(room.id, {
          status: draft.status,
          ...(note ? { statusNote: note } : {}),
        });

        if (draft.status === "MAINTENANCE") {
          return statusResult;
        }
      }

      return null;
    },
    onSuccess: async (statusResult) => {
      await refreshRooms();
      setDialog(null);
      setFormError(null);
      await showMaintenanceBookingWarning(statusResult);
    },
    onError: (error: unknown) => {
      setFormError(catalogErrorMessage(error, "Could not save this room."));
    },
  });

  const filteredRooms = rooms.filter((room) => {
    const matchesSearch = room.number
      .toLowerCase()
      .includes(search.trim().toLowerCase());
    const matchesStatus =
      status === "" ||
      (status === "OCCUPIED" ? room.occupied : room.status === status);
    const matchesCategory =
      category === "" || String(room.categoryId) === category;

    return matchesSearch && matchesStatus && matchesCategory;
  });

  const pageCount = Math.max(1, Math.ceil(filteredRooms.length / roomsPerPage));
  const currentPage = Math.min(page, pageCount);
  const pageStart = (currentPage - 1) * roomsPerPage;
  const visibleRooms = filteredRooms.slice(pageStart, pageStart + roomsPerPage);

  const clearFilters = () => {
    setSearch("");
    setStatus("");
    setCategory("");
    setPage(1);
  };

  const removeRoom = async (room: HotelRoom) => {
    if (!canDeleteRoom(room)) {
      return;
    }

    const result = await Swal.fire({
      title: "Are you sure?",
      text: `Delete room ${room.number}?`,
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
    setDeletingId(room.id);
    deleteMutation.mutate(room.id);
  };

  const summaryValue = (label: string): string => {
    if (!roomsQuery.data) {
      return "—";
    }

    if (label === "Total Rooms") {
      return String(rooms.length);
    }

    if (label === "Occupied Rooms") {
      return String(rooms.filter((room) => room.occupied).length);
    }

    if (label === "Available Rooms") {
      return String(
        rooms.filter((room) => room.status === "AVAILABLE" && !room.occupied)
          .length,
      );
    }

    return String(rooms.filter((room) => room.status === "MAINTENANCE").length);
  };

  return (
    <div className="mx-auto max-w-7xl space-y-8">
      <PageHeader
        eyebrow="Hotel Management"
        title="Room Management"
        description="Manage hotel rooms, monitor availability, and track room conditions."
        action={
          <button
            type="button"
            onClick={() => {
              setFormError(null);
              setDialog({ mode: "create" });
            }}
            className="flex items-center gap-2 self-start rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-emerald-950 shadow-sm transition hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 sm:self-auto"
          >
            <BedDouble size={18} className="text-emerald-700" />
            Add New Room
          </button>
        }
      />

      <section>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-emerald-950">
            Room Overview
          </h2>

          <span className="text-xs text-slate-400">
            {roomsQuery.data ? `${rooms.length} rooms` : "—"}
          </span>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {roomSummaryCards.map((item) => {
            const Icon = item.icon;

            return (
              <div
                key={item.label}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div className="flex items-center gap-2">
                  <span className={`size-2.5 rounded-full ${item.color}`} />
                  <p className="text-sm text-slate-500">{item.label}</p>
                </div>

                <div className="mt-3 flex items-center justify-between">
                  <p className="text-3xl font-bold text-emerald-950">
                    {summaryValue(item.label)}
                  </p>

                  <Icon size={21} className="text-slate-400" />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {roomsQuery.isError ? (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          <p>
            {catalogErrorMessage(roomsQuery.error, "Could not load rooms.")}
          </p>
          <button
            type="button"
            onClick={() => void roomsQuery.refetch()}
            className="mt-2 font-medium underline"
          >
            Try again
          </button>
        </div>
      ) : null}

      {categoriesQuery.isError ? (
        <p
          role="alert"
          className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800"
        >
          {catalogErrorMessage(
            categoriesQuery.error,
            "Could not load room categories.",
          )}
        </p>
      ) : null}

      {formError && !dialog ? (
        <p
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {formError}
        </p>
      ) : null}

      <FilterPanel
        title="Filter Rooms"
        description="Find rooms using different criteria."
        icon={Filter}
        onClear={clearFilters}
      >
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="sm:col-span-2 lg:col-span-1">
            <label
              htmlFor="room-search"
              className="mb-2 block text-sm font-medium text-slate-700"
            >
              Search Room
            </label>

            <div className="relative">
              <Search
                size={18}
                className="absolute top-1/2 left-3 -translate-y-1/2 text-slate-400"
              />

              <input
                id="room-search"
                type="text"
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(1);
                }}
                placeholder="Search by room number..."
                className="w-full rounded-xl border border-slate-200 py-3 pr-4 pl-10 text-sm outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="room-status"
              className="mb-2 block text-sm font-medium text-slate-700"
            >
              Room Status
            </label>

            <select
              id="room-status"
              value={status}
              onChange={(event) => {
                setStatus(event.target.value);
                setPage(1);
              }}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
            >
              <option value="">All Statuses</option>

              {roomStatuses.map((item) => (
                <option key={item} value={item}>
                  {item.replace("_", " ")}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="room-category"
              className="mb-2 block text-sm font-medium text-slate-700"
            >
              Room Category
            </label>

            <select
              id="room-category"
              value={category}
              onChange={(event) => {
                setCategory(event.target.value);
                setPage(1);
              }}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
            >
              <option value="">All Categories</option>

              {categories.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </FilterPanel>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-5 py-5 sm:px-6">
          <h2 className="font-semibold text-emerald-950">Room Inventory</h2>

          <p className="mt-1 text-xs text-slate-500">
            View and manage all hotel rooms.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-225 text-left text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500">
              <tr>
                <th className="px-5 py-4 font-semibold">Room Number</th>
                <th className="px-5 py-4 font-semibold">Category</th>
                <th className="px-5 py-4 font-semibold">Capacity</th>
                <th className="px-5 py-4 font-semibold">Room Status</th>
                <th className="px-5 py-4 font-semibold">Actions</th>
              </tr>
            </thead>

            <tbody>
              {roomsQuery.isPending ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-5 py-16 text-center text-sm text-slate-500"
                  >
                    Loading rooms...
                  </td>
                </tr>
              ) : filteredRooms.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-16 text-center">
                    <BedDouble size={32} className="mx-auto text-slate-300" />

                    <p className="mt-3 font-medium text-slate-700">
                      {rooms.length === 0 ? "No rooms yet" : "No rooms found"}
                    </p>

                    <p className="mt-1 text-xs text-slate-400">
                      {rooms.length === 0
                        ? "Add a room to start the inventory."
                        : "Try changing your search or filter."}
                    </p>
                  </td>
                </tr>
              ) : (
                visibleRooms.map((room) => (
                  <tr key={room.id} className="border-t border-slate-100">
                    <td className="px-5 py-4">
                      <p className="font-medium text-slate-800">
                        {room.number}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-400">
                        Floor {room.floor}
                      </p>
                    </td>
                    <td className="px-5 py-4 text-slate-600">
                      {room.category.name}
                    </td>
                    <td className="px-5 py-4 text-slate-600">
                      {room.category.capacity} Guests
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={statusBadgeClass(room.status)}>
                          {room.status.replace("_", " ")}
                        </span>
                        {room.occupied ? (
                          <span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-700">
                            OCCUPIED
                          </span>
                        ) : null}
                      </div>
                      {room.statusNote ? (
                        <p className="mt-1 max-w-48 text-xs text-slate-400">
                          {room.statusNote}
                        </p>
                      ) : null}
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex gap-2">
                        <button
                          type="button"
                          aria-label={`Edit room ${room.number}`}
                          onClick={() => {
                            setFormError(null);
                            setDialog({ mode: "edit", room });
                          }}
                          className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete room ${room.number}`}
                          disabled={
                            !canDeleteRoom(room) || deletingId === room.id
                          }
                          title={deleteRoomTitle(room)}
                          onClick={() => void removeRoom(room)}
                          className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          {deletingId === room.id ? "Deleting..." : "Delete"}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {roomsQuery.data ? (
          <div className="flex flex-col gap-3 border-t border-slate-100 px-5 py-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-slate-400">
              {filteredRooms.length === 0
                ? "Showing 0 rooms"
                : `Showing ${pageStart + 1}–${pageStart + visibleRooms.length} of ${filteredRooms.length} rooms`}
            </p>

            {pageCount > 1 ? (
              <nav aria-label="Room pages" className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setPage(currentPage - 1)}
                  disabled={currentPage === 1}
                  className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Previous
                </button>

                {Array.from({ length: pageCount }, (_, index) => index + 1).map(
                  (number) => (
                    <button
                      key={number}
                      type="button"
                      aria-label={`Page ${number}`}
                      aria-current={number === currentPage ? "page" : undefined}
                      onClick={() => setPage(number)}
                      className={
                        number === currentPage
                          ? "rounded-lg bg-emerald-800 px-3 py-1.5 text-xs font-medium text-white"
                          : "rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      }
                    >
                      {number}
                    </button>
                  ),
                )}

                <button
                  type="button"
                  onClick={() => setPage(currentPage + 1)}
                  disabled={currentPage === pageCount}
                  className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Next
                </button>
              </nav>
            ) : null}
          </div>
        ) : null}
      </section>

      {dialog ? (
        <RoomDialog
          key={dialog.mode === "edit" ? dialog.room.id : "create"}
          mode={dialog.mode}
          room={dialog.mode === "edit" ? dialog.room : undefined}
          categories={categories}
          isSubmitting={saveMutation.isPending}
          errorMessage={formError}
          onClose={() => {
            if (!saveMutation.isPending) {
              setDialog(null);
              setFormError(null);
            }
          }}
          onCreate={(draft) => {
            setFormError(null);
            saveMutation.mutate({ mode: "create", draft });
          }}
          onUpdate={(draft) => {
            if (dialog.mode !== "edit") {
              return;
            }

            setFormError(null);
            saveMutation.mutate({ mode: "edit", room: dialog.room, draft });
          }}
        />
      ) : null}
    </div>
  );
}

async function showMaintenanceBookingWarning(
  statusResult: UpdateRoomStatusResponse | null,
) {
  const bookings = statusResult?.warnings?.futureConfirmedBookings ?? [];

  if (bookings.length === 0) {
    return;
  }

  const items = bookings
    .map(
      (booking) =>
        `<li><strong>${escapeHtml(booking.reference)}</strong> — ${escapeHtml(booking.leadGuestName)}<br />Check-in ${escapeHtml(formatStayDate(booking.checkIn))}, Check-out ${escapeHtml(formatStayDate(booking.checkOut))}</li>`,
    )
    .join("");

  await Swal.fire({
    title: `Room ${statusResult?.number ?? ""} is in maintenance`,
    icon: "warning",
    html: `<p>Existing bookings are preserved.</p><ul style="margin:12px 0 0;padding-left:1.25rem;text-align:left">${items}</ul>`,
    confirmButtonText: "OK",
    confirmButtonColor: "#047857",
  });
}

function formatStayDate(value: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function canDeleteRoom(room: HotelRoom): boolean {
  return room.bookingCount === 0;
}

function deleteRoomTitle(room: HotelRoom): string | undefined {
  if (canDeleteRoom(room)) {
    return undefined;
  }

  return "This room has bookings, so it cannot be deleted. Retire it instead.";
}

function statusBadgeClass(status: RoomStatus): string {
  if (status === "AVAILABLE") {
    return "rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700";
  }

  if (status === "MAINTENANCE") {
    return "rounded-full bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-700";
  }

  return "rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-500";
}

export default RoomsPage;
