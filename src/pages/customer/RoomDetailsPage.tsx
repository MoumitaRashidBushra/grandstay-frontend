import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, BedDouble, CheckCircle2, Users } from "lucide-react";
import { useMemo } from "react";
import {
  Link,
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import { formatTaka, getCategory } from "../../services/roomCatalogService";

import {
  getTodayDateInputValue,
  isValidDateInputValue,
} from "../../utils/date";
import { useApiQueryError } from "../../hooks/useApiQueryError";

// Use UTC calendar dates so the stay length is stable across browser timezones.
function countNights(checkIn: string, checkOut: string): number {
  const start = new Date(`${checkIn}T00:00:00Z`).getTime();
  const end = new Date(`${checkOut}T00:00:00Z`).getTime();
  return Math.round((end - start) / 86_400_000);
}

function RoomDetailsPage() {
  const { categoryId } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const roomsPath = location.pathname.startsWith("/customer")
    ? "/customer/rooms"
    : "/rooms";
  const id = Number(categoryId);
  const checkIn = searchParams.get("checkIn") ?? "";
  const checkOut = searchParams.get("checkOut") ?? "";
  const guests = searchParams.get("guests") ?? "";
  const today = getTodayDateInputValue();
  const validStay =
    isValidDateInputValue(checkIn) &&
    checkIn >= today &&
    isValidDateInputValue(checkOut) &&
    checkOut > checkIn &&
    /^[1-9]\d*$/.test(guests);

  const categoryQuery = useQuery({
    // React Query uses this key to identify and cache this category.
    queryKey: ["room-category", id],

    // Fetch the category details from the backend.
    queryFn: () => getCategory(id),

    // Only fetch when the category ID is a valid positive integer.
    enabled: Number.isInteger(id) && id > 0,

    // Don't automatically retry failed requests.
    // The user can retry through our error modal.
    retry: false,

    // Attempt the request even when the browser is offline.
    // This allows the error handler to receive the failure.
    networkMode: "always",
  });
  // Centralized handling for offline and API errors.
  useApiQueryError({
    isError: categoryQuery.isError,
    error: categoryQuery.error,
    title: "Unable to load room details",
    fallbackMessage:
      "We couldn't retrieve this room category. Please try again.",
    onRetry: categoryQuery.refetch,
  });

  const nights = useMemo(
    () => (validStay ? countNights(checkIn, checkOut) : 0),
    [checkIn, checkOut, validStay],
  );
  const category = categoryQuery.data;

  // Detail-loading API failures use the shared modal with a retry action.
  // useEffect(() => {
  //   if (!categoryQuery.isError) return;

  //   showError({
  //     title: "Unable to load room details",
  //     message: "We couldn't retrieve this room category. Please try again.",
  //     confirmText: "Try again",
  //     onConfirm: async () => {
  //       await refetchCategory();
  //     },
  //   });
  // }, [categoryQuery.isError, refetchCategory, showError]);

  const nightlyPrice = Number(category?.nightlyPrice ?? 0);
  const total = nightlyPrice * nights;

  if (!Number.isInteger(id) || id < 1) {
    return (
      <PageMessage
        title="Room not found"
        message="The requested room category is invalid."
      />
    );
  }

  if (categoryQuery.isPending) {
    return (
      <PageMessage
        title="Loading room details"
        message="Please wait while we load this room category."
      />
    );
  }

  if (categoryQuery.isError || !category) {
    return (
      <PageMessage
        title="Room details unavailable"
        message="Close the error message and try again."
      />
    );
  }

  return (
    <main className="mx-auto max-w-5xl space-y-6">
      <Link
        to={
          validStay
            ? `${roomsPath}?checkIn=${checkIn}&checkOut=${checkOut}&guests=${guests}`
            : roomsPath
        }
        className="inline-flex items-center gap-2 text-sm font-medium text-emerald-900 hover:underline"
      >
        <ArrowLeft size={16} aria-hidden="true" /> Back to room search
      </Link>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex min-h-52 items-center justify-center bg-linear-to-br from-emerald-950 to-emerald-800 text-white">
          <BedDouble size={72} aria-hidden="true" />
        </div>
        <div className="space-y-6 p-6 sm:p-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-emerald-800">
                Room category
              </p>
              <h1 className="mt-2 font-serif text-3xl font-bold text-emerald-950">
                {category.name} Room
              </h1>
              <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-600">
                {category.description ||
                  "A comfortable stay at GrandStay Hotel."}
              </p>
            </div>
            <div className="rounded-xl bg-emerald-50 p-4 sm:min-w-44 sm:text-right">
              <p className="text-2xl font-bold text-emerald-950">
                {formatTaka(category.nightlyPrice)}
              </p>
              <p className="text-xs text-slate-600">per night · BDT</p>
            </div>
          </div>

          <div className="flex items-center gap-2 border-y border-slate-100 py-4 text-sm text-slate-700">
            <Users size={18} className="text-emerald-800" aria-hidden="true" />
            Accommodates up to {category.capacity} guests
          </div>

          <div>
            <h2 className="font-semibold text-slate-900">Facilities</h2>
            {category.facilities.length ? (
              <ul className="mt-3 grid gap-3 sm:grid-cols-2">
                {category.facilities.map((facility) => (
                  <li
                    key={facility}
                    className="flex items-center gap-2 text-sm text-slate-600"
                  >
                    <CheckCircle2
                      size={16}
                      className="text-emerald-700"
                      aria-hidden="true"
                    />{" "}
                    {facility}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-sm text-slate-500">
                Facilities have not been listed yet.
              </p>
            )}
          </div>

          {validStay ? (
            <div className="rounded-xl bg-slate-50 p-4">
              <h2 className="font-semibold text-slate-900">
                Your stay estimate
              </h2>
              <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-slate-500">Check-in</dt>
                  <dd className="font-medium text-slate-800">{checkIn}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Check-out</dt>
                  <dd className="font-medium text-slate-800">{checkOut}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Guests</dt>
                  <dd className="font-medium text-slate-800">{guests}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Nights</dt>
                  <dd className="font-medium text-slate-800">{nights}</dd>
                </div>
              </dl>
              <div className="mt-4 flex items-center justify-between border-t border-slate-200 pt-4">
                <span className="text-sm font-medium text-slate-700">
                  Estimated total
                </span>
                <span className="text-xl font-bold text-emerald-950">
                  {formatTaka(total)} BDT
                </span>
              </div>
            </div>
          ) : (
            <p className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-800">
              Choose valid check-in and check-out dates and guest count from
              room search to see your stay total.
            </p>
          )}

          {/* HTL-18 receives the selected category and search criteria in the URL. */}
          <button
            type="button"
            disabled={!validStay || Number(guests) > category.capacity}
            onClick={() =>
              navigate(
                `/customer/booking/new?categoryId=${category.id}&checkIn=${checkIn}&checkOut=${checkOut}&guests=${guests}`,
              )
            }
            className="w-full rounded-xl bg-emerald-950 px-5 py-3 font-semibold text-white transition hover:bg-emerald-900 disabled:cursor-not-allowed disabled:bg-slate-300"
          >
            Book
          </button>
          {validStay && Number(guests) > category.capacity && (
            <p role="alert" className="text-sm text-red-700">
              This category can accommodate up to {category.capacity} guests.
            </p>
          )}
        </div>
      </section>
    </main>
  );
}

function PageMessage({ title, message }: { title: string; message: string }) {
  return (
    <main className="mx-auto max-w-5xl rounded-2xl border border-slate-200 bg-white p-8 text-center">
      <h1 className="text-xl font-semibold text-slate-900">{title}</h1>
      <p className="mt-2 text-sm text-slate-600">{message}</p>
    </main>
  );
}

export default RoomDetailsPage;
