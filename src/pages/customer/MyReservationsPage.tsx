import {
  ArrowRight,
  CalendarCheck,
  CalendarDays,
  ClipboardList,
  Clock,
  Search,
  SlidersHorizontal,
} from "lucide-react";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { NavLink } from "react-router-dom";
import MetricCard from "../../components/MetricCard";
import { useApiQueryError } from "../../hooks/useApiQueryError";
import {
  getMyBookings,
  type CustomerBookingSummary,
} from "../../services/bookingService";
import { formatTaka } from "../../services/roomCatalogService";

function statusLabel(status: CustomerBookingSummary["status"]): string {
  return status.replaceAll("_", " ");
}

function statusClasses(status: CustomerBookingSummary["status"]): string {
  if (status === "CHECKED_OUT") {
    return "bg-slate-100 text-slate-700";
  }
  if (status === "CANCELLED" || status === "NO_SHOW") {
    return "bg-red-50 text-red-700";
  }
  if (status === "CHECKED_IN") {
    return "bg-amber-50 text-amber-700";
  }
  return "bg-emerald-50 text-emerald-700";
}

function MyReservationsPage() {
  const [search, setSearch] = useState("");
  const [showFilters, setShowFilters] = useState(false);
  const [statusFilter, setStatusFilter] = useState("");

  const {
    data: reservations = [],
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ["my-reservations"],
    queryFn: getMyBookings,
    retry: false,
    networkMode: "always",
  });

  useApiQueryError({
    enabled: isError,
    isError,
    error,
    title: "Unable to load reservations",
    fallbackMessage:
      "We couldn't retrieve your hotel reservations. Please try again.",
    onRetry: refetch,
  });

  const today = new Date().toISOString().slice(0, 10);

  const upcoming = reservations.filter(
    (reservation) =>
      reservation.status !== "CANCELLED" &&
      reservation.status !== "NO_SHOW" &&
      reservation.status !== "CHECKED_OUT" &&
      reservation.checkOut > today,
  );

  const pendingCheckIn = reservations.filter(
    (reservation) =>
      reservation.status === "CONFIRMED" &&
      reservation.checkIn >= today &&
      reservation.checkOut > today,
  );

  const reservationStats = [
    {
      title: "Total Reservations",
      value: String(reservations.length),
      description: "All your reservations",
      icon: CalendarDays,
    },
    {
      title: "Upcoming Stays",
      value: String(upcoming.length),
      description: "Your upcoming bookings",
      icon: CalendarCheck,
    },
    {
      title: "Pending Check-in",
      value: String(pendingCheckIn.length),
      description: "Reservations to check in",
      icon: Clock,
    },
  ];

  const filteredReservations = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();

    return reservations.filter((reservation) => {
      const matchesStatus =
        !statusFilter || reservation.status === statusFilter;
      const matchesSearch =
        !normalizedSearch ||
        reservation.reference.toLowerCase().includes(normalizedSearch) ||
        reservation.room.category.toLowerCase().includes(normalizedSearch) ||
        reservation.room.number.toLowerCase().includes(normalizedSearch) ||
        reservation.customer.name.toLowerCase().includes(normalizedSearch) ||
        reservation.leadGuest.name.toLowerCase().includes(normalizedSearch) ||
        reservation.leadGuest.mobile.includes(normalizedSearch);

      return matchesStatus && matchesSearch;
    });
  }, [reservations, search, statusFilter]);

  return (
    <div className="space-y-8">
      {/* Page heading */}
      <section>
        <p className="mb-2 text-sm font-medium text-emerald-700">
          Customer Portal / My Reservations
        </p>

        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              My Reservations
            </h1>

            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">
              View and manage your hotel reservations in one place.
            </p>
          </div>

          <NavLink
            to="/customer/rooms"
            className="inline-flex w-fit items-center gap-2 rounded-xl bg-emerald-950 px-5 py-3 text-sm font-semibold text-white transition hover:bg-emerald-900"
          >
            Browse Rooms
            <ArrowRight size={17} />
          </NavLink>
        </div>
      </section>

      {/* Reservation summary */}
      <section className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {reservationStats.map((stat) => {
          return (
            <MetricCard
              key={stat.title}
              title={stat.title}
              value={stat.value}
              description={stat.description}
              icon={stat.icon}
            />
          );
        })}
      </section>

      {/* Reservation list */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col justify-between gap-4 border-b border-slate-100 p-5 sm:flex-row sm:items-center sm:px-6">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Reservation List
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              All your hotel booking details will appear here.
            </p>
          </div>

          <div className="flex flex-col items-stretch gap-2 sm:flex-row">
            <label className="relative">
              <span className="sr-only">Search reservations</span>
              <Search
                size={16}
                className="absolute top-1/2 left-3 -translate-y-1/2 text-slate-400"
              />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search"
                className="w-full rounded-lg border border-slate-200 py-2 pr-3 pl-9 text-sm outline-none focus:border-emerald-600 sm:w-44"
              />
            </label>

            <button
              type="button"
              onClick={() => setShowFilters((current) => !current)}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-50"
            >
              <SlidersHorizontal size={16} />
              Filter
            </button>
          </div>
        </div>

        {showFilters && (
          <div className="border-b border-slate-100 bg-slate-50 px-5 py-4 sm:px-6">
            <label
              htmlFor="reservation-status-filter"
              className="mb-2 block text-xs font-semibold uppercase tracking-wider text-slate-500"
            >
              Reservation status
            </label>
            <select
              id="reservation-status-filter"
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-600 sm:w-64"
            >
              <option value="">All statuses</option>
              {[
                "CONFIRMED",
                "CHECKED_IN",
                "CHECKED_OUT",
                "CANCELLED",
                "NO_SHOW",
              ].map((status) => (
                <option key={status} value={status}>
                  {status.replaceAll("_", " ")}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Reservation table */}
        <div className="overflow-x-auto">
          <table className="w-full min-w-250 text-left">
            <thead className="bg-slate-50">
              <tr>
                {[
                  "Booking Reference",
                  "Customer",
                  "Lead Guest",
                  "Room Category",
                  "Check-in",
                  "Check-out",
                  "Guests",
                  "Status",
                  "Amount",
                  "Action",
                ].map((heading) => (
                  <th
                    key={heading}
                    className="whitespace-nowrap px-5 py-4 text-xs font-semibold uppercase tracking-wider text-slate-500"
                  >
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>
            {!isLoading && filteredReservations.length > 0 && (
              <tbody className="divide-y divide-slate-100">
                {filteredReservations.map((reservation) => (
                  <tr
                    key={reservation.reference}
                    className="text-sm text-slate-700"
                  >
                    <td className="whitespace-nowrap px-5 py-4">
                      <span className="font-semibold text-emerald-950">
                        {reservation.reference}
                      </span>
                    </td>
                    <td className="px-5 py-4">
                      <p className="font-medium text-slate-900">
                        {reservation.customer.name}
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        {reservation.customer.mobile ?? "Mobile unavailable"}
                      </p>
                    </td>
                    <td className="px-5 py-4">
                      <p className="font-medium text-slate-900">
                        {reservation.leadGuest.name}
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        {reservation.leadGuest.mobile}
                      </p>
                    </td>
                    <td className="whitespace-nowrap px-5 py-4">
                      <p className="font-medium text-slate-900">
                        {reservation.room.category}
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        Room {reservation.room.number} · Floor{" "}
                        {reservation.room.floor}
                      </p>
                    </td>
                    <td className="whitespace-nowrap px-5 py-4">
                      {reservation.checkIn}
                    </td>
                    <td className="whitespace-nowrap px-5 py-4">
                      {reservation.checkOut}
                    </td>
                    <td className="whitespace-nowrap px-5 py-4">
                      {reservation.guests}
                    </td>
                    <td className="whitespace-nowrap px-5 py-4">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${statusClasses(reservation.status)}`}
                      >
                        {statusLabel(reservation.status)}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-5 py-4 font-semibold text-slate-900">
                      {formatTaka(reservation.totalAmount)}
                    </td>
                    <td className="whitespace-nowrap px-5 py-4">
                      <a
                        href={`/api/v1/bookings/${reservation.reference}/confirmation.pdf`}
                        className="text-sm font-semibold text-emerald-700 hover:text-emerald-900"
                      >
                        PDF
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            )}
          </table>
        </div>

        {isLoading && (
          <div className="px-5 py-16 text-center text-sm text-slate-500">
            Loading reservations...
          </div>
        )}

        {!isLoading && !isError && filteredReservations.length === 0 && (
          <div className="flex flex-col items-center justify-center px-5 py-16 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-800">
              <ClipboardList size={30} />
            </div>

            <h3 className="mt-5 text-lg font-bold text-slate-900">
              {reservations.length === 0
                ? "No Reservations Yet"
                : "No Matching Reservations"}
            </h3>

            <p className="mt-2 max-w-md text-sm leading-6 text-slate-500">
              {reservations.length === 0
                ? "You haven't made any reservations yet. Once you book a room, your reservation details and booking status will appear here."
                : "Try a different search or clear the status filter."}
            </p>

            {reservations.length === 0 && (
              <NavLink
                to="/customer/rooms"
                className="mt-6 inline-flex items-center gap-2 rounded-xl border border-emerald-800 px-5 py-3 text-sm font-semibold text-emerald-900 transition hover:bg-emerald-50"
              >
                Explore Available Rooms
                <ArrowRight size={17} />
              </NavLink>
            )}
          </div>
        )}
      </section>

      {/* Helpful note */}
      <div className="rounded-xl border border-slate-200 bg-slate-100/70 p-4">
        <p className="text-sm leading-6 text-slate-600">
          <span className="font-semibold text-slate-800">
            Reservation information:
          </span>{" "}
          Your booking reference, room details, stay dates and reservation
          status will be available here after a successful booking.
        </p>
      </div>
    </div>
  );
}

export default MyReservationsPage;
