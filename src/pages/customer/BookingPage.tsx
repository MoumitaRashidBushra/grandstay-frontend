import { useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { toast } from "sonner";

import { useAuth } from "../../hooks/useAuth";
import { useErrorModal } from "../../context/ErrorModalContextStore";
import { useApiQueryError } from "../../hooks/useApiQueryError";
import {
  createBooking,
  getBookingQuote,
  type BookingConfirmation,
  type BookingDetails,
  type BookingQuoteResponse,
} from "../../services/bookingService";
import { formatTaka, getCategory } from "../../services/roomCatalogService";
import {
  getTodayDateInputValue,
  isValidDateInputValue,
} from "../../utils/date";
import api from "../../services/api";

const MOBILE_PATTERN = /^01[3-9]\d{8}$/;
const CARD_PATTERN = /^\d{4}(?: ?\d{4}){3}$/;
const EXPIRY_PATTERN = /^(0[1-9]|1[0-2])\/\d{2}$/;
const CVC_PATTERN = /^\d{3,4}$/;

function countNights(checkIn: string, checkOut: string): number {
  const start = new Date(`${checkIn}T00:00:00Z`).getTime();
  const end = new Date(`${checkOut}T00:00:00Z`).getTime();

  return Math.round((end - start) / 86_400_000);
}

function validateBookingDates(
  categoryId: number,
  checkIn: string,
  checkOut: string,
  guests: number,
): string | null {
  if (!Number.isInteger(categoryId) || categoryId < 1) {
    return "Invalid room category. Please search for a room again.";
  }

  if (!isValidDateInputValue(checkIn) || checkIn < getTodayDateInputValue()) {
    return "Check-in must be today or a future date.";
  }

  if (!isValidDateInputValue(checkOut) || checkOut <= checkIn) {
    return "Check-out must be after check-in.";
  }

  if (countNights(checkIn, checkOut) > 30) {
    return "A booking cannot exceed 30 nights.";
  }

  if (!Number.isInteger(guests) || guests < 1) {
    return "Guest count must be at least one.";
  }

  return null;
}

// Identify declined payments without displaying raw backend messages.
function isPaymentDeclined(error: unknown): boolean {
  if (!error || typeof error !== "object") {
    return false;
  }

  const response = (
    error as {
      response?: {
        data?: {
          code?: unknown;
          message?: unknown;
        };
      };
    }
  ).response;

  const data = response?.data;

  if (!data) {
    return false;
  }

  if (data.code === "PAYMENT_DECLINED") {
    return true;
  }

  const message = Array.isArray(data.message)
    ? data.message.join(" ")
    : typeof data.message === "string"
      ? data.message
      : "";

  return /unsupported test card|card.*declined|payment.*declined/i.test(
    message,
  );
}

function BookingPage() {
  const { showError } = useErrorModal();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();

  const categoryId = Number(searchParams.get("categoryId"));
  const checkIn = searchParams.get("checkIn") ?? "";
  const checkOut = searchParams.get("checkOut") ?? "";
  const guests = Number(searchParams.get("guests"));

  const detailsError = validateBookingDates(
    categoryId,
    checkIn,
    checkOut,
    guests,
  );

  const {
    data: category,
    isLoading: isCategoryLoading,
    isError: isCategoryError,
    error: categoryError,
    refetch: refetchCategory,
  } = useQuery({
    queryKey: ["room-category", categoryId],
    queryFn: () => getCategory(categoryId),
    enabled: !detailsError,
    retry: false,
    networkMode: "always",
  });

  // Reusable handling for category-loading API and network errors.
  useApiQueryError({
    enabled: !detailsError,
    isError: isCategoryError,
    error: categoryError,
    title: "Unable to load booking details",
    fallbackMessage:
      "We couldn't retrieve the selected room category. Please try again.",
    onRetry: refetchCategory,
  });

  const [guestName, setGuestName] = useState(user?.fullName ?? "");
  const [mobile, setMobile] = useState(user?.mobile ?? "");

  const [quote, setQuote] = useState<BookingQuoteResponse | null>(null);

  const [confirmation, setConfirmation] = useState<BookingConfirmation | null>(
    null,
  );

  const [cardNumber, setCardNumber] = useState("");
  const [expiry, setExpiry] = useState("");
  const [cvc, setCvc] = useState("");

  const [isQuoting, setIsQuoting] = useState(false);
  const [isBooking, setIsBooking] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);

  const [pageError, setPageError] = useState("");

  const idempotencyKeyRef = useRef<string | null>(null);

  const guestError = useMemo(() => {
    if (!guestName.trim()) {
      return "Lead guest name is required.";
    }

    if (guestName.trim().length > 120) {
      return "Name cannot exceed 120 characters.";
    }

    if (!MOBILE_PATTERN.test(mobile.trim())) {
      return "Enter a valid Bangladesh mobile number.";
    }

    return "";
  }, [guestName, mobile]);

  const paymentError = useMemo(() => {
    if (!CARD_PATTERN.test(cardNumber.trim())) {
      return "Enter a valid 16-digit test card number.";
    }

    if (!EXPIRY_PATTERN.test(expiry.trim())) {
      return "Enter expiry in MM/YY format.";
    }

    if (!CVC_PATTERN.test(cvc.trim())) {
      return "Enter a valid 3- or 4-digit CVC.";
    }

    return "";
  }, [cardNumber, expiry, cvc]);

  const requestDetails: BookingDetails = {
    categoryId,
    checkIn,
    checkOut,
    guests,
    leadGuest: {
      name: guestName.trim(),
      mobile: mobile.trim(),
    },
  };

  const handleGetQuote = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    setPageError("");

    if (!category || detailsError) {
      setPageError(detailsError ?? "Room category information is unavailable.");
      return;
    }

    if (guests > category.capacity) {
      setPageError(
        `This category can accommodate up to ${category.capacity} guests.`,
      );
      return;
    }

    if (guestError) {
      setPageError(guestError);
      return;
    }

    setIsQuoting(true);

    try {
      const result = await getBookingQuote(requestDetails);

      setQuote(result);
      setCardNumber("");
      setExpiry("");
      setCvc("");
      idempotencyKeyRef.current = null;

      toast.success("Booking quote generated.");
    } catch {
      setQuote(null);
      showError({
        title: "Unable to generate booking quote",
        message: "Unable to calculate your booking total. Please try again.",
        confirmText: "Got it",
      });
    } finally {
      setIsQuoting(false);
    }
  };

  const handleCreateBooking = async (
    event: React.FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();

    setPageError("");

    if (!quote) {
      setPageError("Please generate a booking quote first.");
      return;
    }

    if (paymentError) {
      setPageError(paymentError);
      return;
    }

    setIsBooking(true);

    try {
      if (!idempotencyKeyRef.current) {
        idempotencyKeyRef.current = crypto.randomUUID();
      }

      const result = await createBooking(
        {
          ...requestDetails,
          payment: {
            cardNumber: cardNumber.replace(/\s/g, ""),
            expiry: expiry.trim(),
            cvc: cvc.trim(),
            expectedTotal: quote.total,
          },
        },
        idempotencyKeyRef.current,
      );

      setConfirmation(result);

      setCardNumber("");
      setExpiry("");
      setCvc("");

      toast.success("Booking confirmed successfully.");
    } catch (error) {
      if (isPaymentDeclined(error)) {
        // A declined attempt must use a fresh key when the customer retries.
        idempotencyKeyRef.current = null;

        showError({
          title: "Payment declined",
          message:
            "Your card was not accepted. Please check your card details or try another test card.",
          confirmText: "Try again",
        });
        return;
      }

      showError({
        title: "Unable to complete booking",
        message: "Unable to complete your booking. Please try again.",
        confirmText: "Got it",
      });
    } finally {
      setIsBooking(false);
    }
  };

  const handleDownloadConfirmation = async () => {
    if (!confirmation) return;

    setIsDownloading(true);

    try {
      const path = confirmation.confirmationUrl.replace(/^\/api\/v1(?=\/)/, "");

      const response = await api.get<Blob>(path, {
        responseType: "blob",
      });

      const fileUrl = URL.createObjectURL(response.data);
      const anchor = document.createElement("a");

      anchor.href = fileUrl;
      anchor.download = `GrandStay-${confirmation.reference}-confirmation.pdf`;

      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();

      URL.revokeObjectURL(fileUrl);
    } catch {
      showError({
        title: "Unable to download confirmation",
        message: "Unable to download the confirmation PDF. Please try again.",
        confirmText: "Got it",
      });
    } finally {
      setIsDownloading(false);
    }
  };

  if (detailsError) {
    return (
      <PageMessage title="Invalid booking details" message={detailsError} />
    );
  }

  if (isCategoryLoading) {
    return (
      <PageMessage
        title="Loading booking details"
        message="Please wait while we load your selected room category."
      />
    );
  }

  if (isCategoryError || !category) {
    return (
      <PageMessage
        title="Room details unavailable"
        message="We could not load this category. Please return to room search and select a room again."
      />
    );
  }

  if (guests > category.capacity) {
    return (
      <PageMessage
        title="Guest limit exceeded"
        message={`This category accommodates up to ${category.capacity} guests. Please select another category.`}
      />
    );
  }

  if (confirmation) {
    return (
      <main className="mx-auto max-w-3xl space-y-6 pb-12">
        <section className="rounded-2xl border border-emerald-200 bg-white p-6 text-center shadow-sm sm:p-8">
          <div
            aria-hidden="true"
            className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-2xl text-emerald-800"
          >
            ✓
          </div>

          <h1 className="mt-4 text-2xl font-bold text-emerald-950">
            Booking confirmed
          </h1>

          <p className="mt-2 text-slate-600">
            Your reservation has been successfully created.
          </p>

          <p className="mt-5 text-sm text-slate-500">Booking reference</p>

          <p className="text-xl font-bold tracking-wide text-slate-900">
            {confirmation.reference}
          </p>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900">
            Reservation summary
          </h2>

          <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
            <SummaryItem
              label="Room"
              value={`${confirmation.room.number} · ${confirmation.room.category}`}
            />

            <SummaryItem
              label="Floor"
              value={String(confirmation.room.floor)}
            />

            <SummaryItem label="Check-in" value={confirmation.checkIn} />
            <SummaryItem label="Check-out" value={confirmation.checkOut} />

            <SummaryItem label="Nights" value={String(confirmation.nights)} />

            <SummaryItem label="Guests" value={String(confirmation.guests)} />

            <SummaryItem
              label="Payment"
              value={`Paid · **** ${confirmation.payment.cardLast4}`}
            />

            <SummaryItem
              label="Amount paid"
              value={`${formatTaka(confirmation.total)} BDT`}
            />
          </dl>

          <button
            type="button"
            onClick={handleDownloadConfirmation}
            disabled={isDownloading}
            className="mt-6 w-full rounded-xl bg-emerald-950 px-5 py-3 font-semibold text-white hover:bg-emerald-900 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isDownloading ? "Preparing PDF..." : "Download confirmation PDF"}
          </button>
        </section>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-4xl space-y-6 pb-12">
      <header>
        <p className="text-sm font-semibold uppercase tracking-wide text-emerald-800">
          Complete your reservation
        </p>

        <h1 className="mt-1 text-2xl font-bold text-slate-950">
          Booking details
        </h1>

        <p className="mt-2 text-sm text-slate-600">
          Provide guest information, review your booking quote, and complete the
          simulated payment.
        </p>
      </header>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-slate-900">
          Your selected stay
        </h2>

        <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
          <SummaryItem label="Room category" value={category.name} />

          <SummaryItem
            label="Maximum capacity"
            value={`${category.capacity} guests`}
          />

          <SummaryItem label="Check-in" value={checkIn} />
          <SummaryItem label="Check-out" value={checkOut} />
          <SummaryItem label="Guests" value={String(guests)} />

          <SummaryItem
            label="Nights"
            value={String(countNights(checkIn, checkOut))}
          />

          <SummaryItem
            label="Nightly price"
            value={`${formatTaka(category.nightlyPrice)} BDT`}
          />
        </dl>
      </section>

      <form
        onSubmit={handleGetQuote}
        className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
      >
        <h2 className="text-lg font-semibold text-slate-900">
          1. Lead guest details
        </h2>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Field
            label="Lead guest name"
            value={guestName}
            onChange={(value) => {
              setGuestName(value);
              setQuote(null);
              setPageError("");
              idempotencyKeyRef.current = null;
            }}
            placeholder="Full name"
            maxLength={120}
          />

          <Field
            label="Mobile number"
            value={mobile}
            onChange={(value) => {
              setMobile(value);
              setQuote(null);
              setPageError("");
              idempotencyKeyRef.current = null;
            }}
            placeholder="01712345678"
            inputMode="tel"
          />
        </div>

        <p className="mt-2 text-xs text-slate-500">
          Enter a Bangladesh mobile number in the format 01XXXXXXXXX.
        </p>

        <button
          type="submit"
          disabled={isQuoting || Boolean(guestError)}
          className="mt-5 rounded-xl bg-emerald-950 px-5 py-3 font-semibold text-white hover:bg-emerald-900 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isQuoting ? "Calculating quote..." : "Get booking quote"}
        </button>
      </form>

      {quote && (
        <section className="rounded-2xl border border-emerald-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900">
            2. Server-calculated quote
          </h2>

          <p className="mt-1 text-sm text-slate-600">
            This amount comes from the booking API and will be used for payment
            verification.
          </p>

          <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
            <SummaryItem label="Category" value={quote.category} />

            <SummaryItem
              label="Stay duration"
              value={`${quote.nights} nights`}
            />

            <SummaryItem
              label="Price per night"
              value={`${formatTaka(quote.nightlyPrice)} BDT`}
            />

            <SummaryItem label="Guests" value={String(quote.guests)} />
          </dl>

          <div className="mt-5 flex items-center justify-between border-t border-slate-200 pt-4">
            <span className="font-semibold text-slate-700">Total payable</span>

            <span className="text-2xl font-bold text-emerald-950">
              {formatTaka(quote.total)} BDT
            </span>
          </div>
        </section>
      )}

      {quote && (
        <form
          onSubmit={handleCreateBooking}
          className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
        >
          <h2 className="text-lg font-semibold text-slate-900">
            3. Simulated payment
          </h2>

          <p className="mt-1 text-sm text-amber-800">
            Test payment only. Do not enter real card details.
          </p>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Field
                label="Test card number"
                value={cardNumber}
                onChange={(value) => {
                  setCardNumber(value);
                  setPageError("");
                  idempotencyKeyRef.current = null;
                }}
                placeholder="4242 4242 4242 4242"
                inputMode="numeric"
              />
            </div>

            <Field
              label="Expiry (MM/YY)"
              value={expiry}
              onChange={(value) => {
                setExpiry(value);
                setPageError("");
                idempotencyKeyRef.current = null;
              }}
              placeholder="12/29"
            />

            <Field
              label="CVC"
              value={cvc}
              onChange={(value) => {
                setCvc(value);
                setPageError("");
                idempotencyKeyRef.current = null;
              }}
              placeholder="123"
              inputMode="numeric"
            />
          </div>

          <p className="mt-3 text-xs text-slate-500">
            Successful test card: 4242424242424242. No real charge will be made.
          </p>

          <button
            type="submit"
            disabled={isBooking || Boolean(paymentError)}
            className="mt-5 w-full rounded-xl bg-emerald-950 px-5 py-3 font-semibold text-white hover:bg-emerald-900 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isBooking
              ? "Processing booking..."
              : `Pay ${formatTaka(quote.total)} and confirm booking`}
          </button>
        </form>
      )}

      {pageError && (
        <div
          role="alert"
          aria-live="assertive"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          {pageError}
        </div>
      )}
    </main>
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder,
  maxLength,
  inputMode,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  maxLength?: number;
  inputMode?: "text" | "tel" | "numeric";
}) {
  const id = label.toLowerCase().replace(/[^a-z0-9]+/g, "-");

  return (
    <div>
      <label
        htmlFor={id}
        className="mb-1.5 block text-sm font-medium text-slate-700"
      >
        {label}
      </label>

      <input
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        maxLength={maxLength}
        inputMode={inputMode}
        className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm outline-none transition focus:border-emerald-700 focus:ring-2 focus:ring-emerald-100"
      />
    </div>
  );
}

function SummaryItem({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-slate-500">{label}</dt>
      <dd className="mt-1 font-medium text-slate-900">{value}</dd>
    </div>
  );
}

function PageMessage({ title, message }: { title: string; message: string }) {
  return (
    <main className="mx-auto max-w-3xl rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
      <h1 className="text-xl font-semibold text-slate-900">{title}</h1>

      <p className="mt-2 text-sm text-slate-600">{message}</p>
    </main>
  );
}

export default BookingPage;
