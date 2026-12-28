import { useQuery } from "@tanstack/react-query";
import type { LucideIcon } from "lucide-react";
import {
  ArrowRight,
  BedDouble,
  CalendarDays,
  CheckCircle2,
  Search,
  Sparkles,
  Users,
} from "lucide-react";
import { useState, type FormEvent } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import {
  availabilityErrorMessage,
  searchAvailability,
  type AvailableCategory,
} from "../../services/availabilityService";
import { formatTaka } from "../../services/roomCatalogService";
import {
  getTodayDateInputValue,
  isValidDateInputValue,
} from "../../utils/date";
import { LoaderCircle } from "lucide-react";

function BrowseRoomsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const today = getTodayDateInputValue();

  // Read and validate the booking search values from the URL.
  const requestedCheckIn = searchParams.get("checkIn") ?? "";
  const requestedCheckOut = searchParams.get("checkOut") ?? "";

  const initialCheckIn =
    isValidDateInputValue(requestedCheckIn) && requestedCheckIn >= today
      ? requestedCheckIn
      : "";

  const initialCheckOut =
    isValidDateInputValue(requestedCheckOut) &&
    requestedCheckOut > (initialCheckIn || today)
      ? requestedCheckOut
      : "";

  const requestedGuests = searchParams.get("guests");

  const initialGuests =
    requestedGuests && ["1", "2", "3", "4"].includes(requestedGuests)
      ? requestedGuests
      : "1";

  const [checkIn, setCheckIn] = useState(initialCheckIn);
  const [checkOut, setCheckOut] = useState(initialCheckOut);
  const [guests, setGuests] = useState(initialGuests);
  const [selectedCategory, setSelectedCategory] = useState("ALL");
  const [searchError, setSearchError] = useState("");
  // A submitted search is represented in the URL, so returning from room details
  // restores the same search and lets React Query reuse its cached result.
  const [hasSearched, setHasSearched] = useState(() => {
    if (
      !initialCheckIn ||
      !initialCheckOut ||
      !["1", "2", "3", "4"].includes(initialGuests)
    ) {
      return false;
    }

    const initialNights =
      (Date.parse(`${initialCheckOut}T00:00:00Z`) -
        Date.parse(`${initialCheckIn}T00:00:00Z`)) /
      (24 * 60 * 60 * 1000);

    return initialNights > 0 && initialNights <= 30;
  });
  const [dialog, setDialog] = useState<{
    title: string;
    message: string;
  } | null>(null);

  const [noRoomsDialogDismissed, setNoRoomsDialogDismissed] = useState(false);

  const urlCheckIn = searchParams.get("checkIn") ?? "";
  const urlCheckOut = searchParams.get("checkOut") ?? "";
  const urlGuests = searchParams.get("guests") ?? "";
  const searchReady =
    hasSearched &&
    isValidDateInputValue(urlCheckIn) &&
    urlCheckIn >= today &&
    isValidDateInputValue(urlCheckOut) &&
    urlCheckOut > urlCheckIn &&
    ["1", "2", "3", "4"].includes(urlGuests);

  const availabilityQuery = useQuery({
    queryKey: ["availability", urlCheckIn, urlCheckOut, urlGuests],
    queryFn: () =>
      searchAvailability({
        checkIn: urlCheckIn,
        checkOut: urlCheckOut,
        guests: Number(urlGuests),
      }),
    enabled: searchReady,
  });

  const noRoomsAvailable =
    searchReady &&
    availabilityQuery.isSuccess &&
    availabilityQuery.data.categories.length === 0;

  const activeDialog =
    dialog ??
    (noRoomsAvailable && !noRoomsDialogDismissed
      ? {
          title: "No Rooms Available",
          message:
            "Sorry, no rooms are available for the selected dates and number of guests. Please try different dates or guest count.",
        }
      : null);

  const clearResults = () => {
    setHasSearched(false);
    if (searchParams.toString() !== "") {
      setSearchParams({}, { replace: true });
    }
  };

  const liveCards = (availabilityQuery.data?.categories ?? []).map((category) =>
    cardFromAvailability(category),
  );
  const visibleCards = liveCards.filter(
    (room) => selectedCategory === "ALL" || room.code === selectedCategory,
  );

  // Validate the booking dates before saving the search criteria.
  const handleSearch = (event: FormEvent<HTMLFormElement>) => {
    setNoRoomsDialogDismissed(false);
    event.preventDefault();

    if (!checkIn || !checkOut) {
      setSearchError("Please select both check-in and check-out dates.");
      clearResults();
      return;
    }

    if (!isValidDateInputValue(checkIn) || checkIn < today) {
      clearResults();
      setSearchError("");
      setDialog({
        title: "Invalid Check-in Date",
        message: "Check-in must be today or later",
      });
      return;
    }

    if (!isValidDateInputValue(checkOut) || checkOut <= checkIn) {
      clearResults();
      setSearchError("");
      setDialog({
        title: "Invalid Check-out Date",
        message: "Check-out must be after check-in",
      });
      return;
    }

    if (!["1", "2", "3", "4"].includes(guests)) {
      setSearchError("Please select between 1 and 4 guests.");
      clearResults();
      return;
    }

    const nights =
      (Date.parse(`${checkOut}T00:00:00Z`) -
        Date.parse(`${checkIn}T00:00:00Z`)) /
      (24 * 60 * 60 * 1000);

    if (nights > 30) {
      clearResults();
      setSearchError("");
      setDialog({
        title: "Stay Duration Limit",
        message:
          "A stay can be at most 30 nights. Please choose a shorter stay.",
      });
      return;
    }

    // Only a valid form submission starts the availability search.
    setSearchParams({ checkIn, checkOut, guests }, { replace: true });
    setSearchError("");
    setHasSearched(true);
  };

  return (
    <main className="mx-auto max-w-7xl space-y-8">
      {/* Page Heading */}
      <section>
        <p className="mb-2 text-sm font-medium text-emerald-800">
          ACCOMMODATION
        </p>

        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h2 className="font-serif text-3xl font-bold text-emerald-950">
              Browse Rooms
            </h2>

            <p className="mt-2 text-sm text-slate-500">
              Explore our room categories and find the right stay for you.
            </p>
          </div>

          <div className="flex items-center gap-2 text-sm text-slate-500">
            <BedDouble size={18} className="text-emerald-800" />
            GrandStay Hotel
          </div>
        </div>
      </section>

      {/* Room Search */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-6">
          <h3 className="font-semibold text-slate-900">Find Your Stay</h3>

          <p className="mt-1 text-sm text-slate-500">
            Choose your dates and number of guests.
          </p>
        </div>

        <form noValidate onSubmit={handleSearch}>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {/* Check-in */}
            <div>
              <label
                htmlFor="checkIn"
                className="mb-2 block text-sm font-medium text-slate-700"
              >
                Check-in
              </label>

              <div className="relative">
                <CalendarDays
                  aria-hidden="true"
                  size={18}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />

                <input
                  id="checkIn"
                  type="date"
                  value={checkIn}
                  required
                  onChange={(event) => {
                    const nextCheckIn = event.target.value;

                    setCheckIn(nextCheckIn);

                    if (checkOut && checkOut <= nextCheckIn) {
                      setCheckOut("");
                    }

                    setSearchError("");
                    clearResults();

                    if (nextCheckIn && nextCheckIn < today) {
                      setDialog({
                        title: "Invalid Check-in Date",
                        message: "Check-in must be today or later",
                      });
                    }
                  }}
                  className="w-full rounded-xl border border-slate-200 py-3 pl-10 pr-3 text-sm outline-none transition focus:border-emerald-700 focus:ring-2 focus:ring-emerald-100"
                />
              </div>
            </div>

            {/* Check-out */}
            <div>
              <label
                htmlFor="checkOut"
                className="mb-2 block text-sm font-medium text-slate-700"
              >
                Check-out
              </label>

              <div className="relative">
                <CalendarDays
                  aria-hidden="true"
                  size={18}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />

                <input
                  id="checkOut"
                  type="date"
                  value={checkOut}
                  required
                  onChange={(event) => {
                    const nextCheckOut = event.target.value;
                    setCheckOut(nextCheckOut);
                    setSearchError("");
                    clearResults();

                    if (nextCheckOut && checkIn && nextCheckOut <= checkIn) {
                      setDialog({
                        title: "Invalid Check-out Date",
                        message: "Check-out must be after check-in",
                      });
                    }
                  }}
                  className="w-full rounded-xl border border-slate-200 py-3 pl-10 pr-3 text-sm outline-none transition focus:border-emerald-700 focus:ring-2 focus:ring-emerald-100"
                />
              </div>
            </div>

            {/* Guests */}
            <div>
              <label
                htmlFor="guests"
                className="mb-2 block text-sm font-medium text-slate-700"
              >
                Guests
              </label>

              <div className="relative">
                <Users
                  aria-hidden="true"
                  size={18}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />

                <select
                  id="guests"
                  value={guests}
                  onChange={(event) => {
                    setGuests(event.target.value);
                    setSearchError("");
                    clearResults();
                  }}
                  className="w-full appearance-none rounded-xl border border-slate-200 bg-white py-3 pl-10 pr-3 text-sm outline-none transition focus:border-emerald-700 focus:ring-2 focus:ring-emerald-100"
                >
                  {[1, 2, 3, 4].map((count) => (
                    <option key={count} value={String(count)}>
                      {count} {count === 1 ? "Guest" : "Guests"}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Search Button */}
            <div className="flex items-end">
              <button
                type="submit"
                disabled={availabilityQuery.isFetching}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-950 px-5 py-3 text-sm font-semibold text-white transition hover:bg-emerald-900 disabled:cursor-not-allowed disabled:opacity-70"
              >
                {availabilityQuery.isFetching ? (
                  <>
                    <LoaderCircle
                      aria-hidden="true"
                      size={18}
                      className="animate-spin"
                    />
                    Searching Rooms...
                  </>
                ) : (
                  <>
                    <Search aria-hidden="true" size={18} />
                    Search Rooms
                  </>
                )}
              </button>
            </div>
          </div>
        </form>

        {searchError && (
          <p
            role="alert"
            className="mt-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            {searchError}
          </p>
        )}

        {searchReady && availabilityQuery.isPending ? (
          <p
            role="status"
            className="mt-4 rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
          >
            Checking which rooms are free for your whole stay...
          </p>
        ) : null}

        {searchReady && availabilityQuery.isError ? (
          <p
            role="alert"
            className="mt-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            {availabilityErrorMessage(
              availabilityQuery.error,
              "Could not search availability.",
            )}
          </p>
        ) : null}

        {searchReady &&
        availabilityQuery.isSuccess &&
        availabilityQuery.data.categories.length > 0 ? (
          <p
            role="status"
            className="mt-4 rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
          >
            Showing rooms free for every night of this stay. Maintenance and
            retired rooms are not offered.
          </p>
        ) : null}
      </section>

      {/* Search results are displayed only after a valid form submission. */}
      {hasSearched && (
        <section className="space-y-5">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <h3 className="font-serif text-2xl font-bold text-emerald-950">
                Our Room Categories
              </h3>

              <p className="mt-1 text-sm text-slate-500">
                Choose an accommodation category that suits your needs.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              {[
                { label: "All Rooms", value: "ALL" },
                { label: "Standard", value: "STD" },
                { label: "Deluxe", value: "DLX" },
                { label: "Suite", value: "STE" },
              ].map((filter) => (
                <button
                  key={filter.value}
                  type="button"
                  aria-pressed={selectedCategory === filter.value}
                  onClick={() => setSelectedCategory(filter.value)}
                  className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
                    selectedCategory === filter.value
                      ? "bg-emerald-950 text-white"
                      : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  {filter.label}
                </button>
              ))}
            </div>
          </div>

          {/* Room Cards */}
          {searchReady &&
          (availabilityQuery.isPending ||
            availabilityQuery.isError) ? null : visibleCards.length > 0 ? (
            <div className="grid gap-6 lg:grid-cols-3">
              {visibleCards.map((room) => (
                <div
                  key={room.key}
                  className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-md"
                >
                  {/* Room Image Placeholder */}
                  <div className="relative flex h-48 items-center justify-center bg-linear-to-br from-emerald-950 to-emerald-800">
                    <BedDouble
                      aria-hidden="true"
                      size={58}
                      className="text-white/80"
                    />

                    <span className="absolute left-4 top-4 rounded-lg bg-white/15 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur">
                      {room.code}
                    </span>

                    {room.name === "Suite" && (
                      <span className="absolute right-4 top-4 flex items-center gap-1 rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-emerald-900">
                        <Sparkles aria-hidden="true" size={13} />
                        Premium
                      </span>
                    )}
                  </div>

                  <div className="space-y-5 p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h4 className="font-serif text-xl font-bold text-emerald-950">
                          {room.name} Room
                        </h4>

                        <p className="mt-1 text-sm text-slate-500">
                          {room.description}
                        </p>
                      </div>

                      <div className="shrink-0 text-right">
                        <p className="text-xl font-bold text-emerald-950">
                          ৳{room.price.toLocaleString("en-BD")}
                        </p>
                        <p className="text-xs text-slate-500">per night</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 border-y border-slate-100 py-3 text-sm text-slate-600">
                      <Users size={17} className="text-emerald-800" />
                      Up to {room.capacity} guests
                    </div>

                    <div>
                      <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">
                        Room Features
                      </p>

                      <div className="grid grid-cols-2 gap-3">
                        {room.features.map(
                          (feature: { label: string; icon: LucideIcon }) => {
                            const FeatureIcon = feature.icon;

                            return (
                              <div
                                key={feature.label}
                                className="flex items-center gap-2 text-xs text-slate-600"
                              >
                                <FeatureIcon
                                  aria-hidden="true"
                                  size={15}
                                  className="shrink-0 text-emerald-800"
                                />
                                {feature.label}
                              </div>
                            );
                          },
                        )}
                      </div>
                    </div>

                    {room.staySummary ? (
                      <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-900">
                        {room.staySummary}
                      </p>
                    ) : (
                      <div className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-500">
                        <CheckCircle2
                          aria-hidden="true"
                          size={14}
                          className="mr-1 inline text-slate-400"
                        />
                        Search your dates to see availability and your stay
                        total.
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        const basePath = location.pathname.startsWith(
                          "/customer",
                        )
                          ? "/customer/rooms"
                          : "/rooms";
                        const params = searchReady
                          ? `?checkIn=${urlCheckIn}&checkOut=${urlCheckOut}&guests=${urlGuests}`
                          : "";
                        navigate(`${basePath}/${room.key}${params}`);
                      }}
                      disabled={!searchReady || !room.staySummary}
                      className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-950 px-4 py-3 text-sm font-semibold text-white transition hover:bg-emerald-900 disabled:cursor-not-allowed disabled:bg-slate-300"
                    >
                      View Details
                      <ArrowRight aria-hidden="true" size={16} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-slate-200 bg-white px-6 py-12 text-center">
              <BedDouble
                aria-hidden="true"
                size={36}
                className="mx-auto text-slate-400"
              />

              <h4 className="mt-4 font-semibold text-slate-900">
                No matching room category
              </h4>

              <p className="mt-2 text-sm text-slate-500">
                {selectedCategory === "ALL"
                  ? "No rooms are free for every night of this stay."
                  : `No ${selectedCategory} rooms are free for every night of this stay.`}
              </p>

              <button
                type="button"
                onClick={() => setSelectedCategory("ALL")}
                className="mt-5 rounded-lg bg-emerald-950 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-900"
              >
                Show Suitable Rooms
              </button>
            </div>
          )}
        </section>
      )}

      {activeDialog && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-sm"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setDialog(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="search-dialog-title"
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-50 text-amber-600">
              <BedDouble aria-hidden="true" size={24} />
            </div>
            <h3
              id="search-dialog-title"
              className="mt-4 text-center text-xl font-semibold text-slate-900"
            >
              {activeDialog.title}
            </h3>
            <p className="mt-2 text-center text-sm leading-6 text-slate-600">
              {activeDialog.message}
            </p>
            <button
              type="button"
              onClick={() => {
                setDialog(null);
                if (noRoomsAvailable) {
                  setNoRoomsDialogDismissed(true);
                }
              }}
              className="mt-6 w-full rounded-xl bg-emerald-950 px-4 py-3 text-sm font-semibold text-white transition hover:bg-emerald-900"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </main>
  );
}

const categoryCodes: Record<string, string> = {
  Standard: "STD",
  Deluxe: "DLX",
  Suite: "STE",
};

function cardFromAvailability(category: AvailableCategory) {
  const nightsLabel = category.nights === 1 ? "night" : "nights";

  return {
    key: String(category.id),
    name: category.name,
    code:
      categoryCodes[category.name] ?? category.name.slice(0, 3).toUpperCase(),
    description: category.description || "No description yet.",
    capacity: category.capacity,
    price: Number(category.nightlyPrice),
    features: category.facilities.map((label) => ({
      label,
      icon: CheckCircle2,
    })),
    staySummary: `${formatTaka(category.nightlyPrice)} per night · ${category.nights} ${nightsLabel} · ${formatTaka(category.total)}`,
  };
}

export default BrowseRoomsPage;
