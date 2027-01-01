import axios from "axios";
import api from "./api";

export interface BookingLeadGuest {
  name: string;
  mobile: string;
}

export interface BookingDetails {
  categoryId: number;
  checkIn: string;
  checkOut: string;
  guests: number;
  leadGuest: BookingLeadGuest;
}

export interface BookingQuoteResponse {
  categoryId: number;
  category: string;
  checkIn: string;
  checkOut: string;
  nights: number;
  guests: number;
  leadGuest: BookingLeadGuest;
  nightlyPrice: string;
  total: string;
}

export interface SimulatedPayment {
  cardNumber: string;
  expiry: string;
  cvc: string;
  expectedTotal: string;
}

export interface CreateBookingRequest extends BookingDetails {
  payment: SimulatedPayment;
}

export interface BookingConfirmation {
  reference: string;
  status: "CONFIRMED";
  room: {
    number: string;
    category: string;
    floor: number;
  };
  checkIn: string;
  checkOut: string;
  nights: number;
  guests: number;
  nightlyPrice: string;
  total: string;
  payment: {
    status: "SUCCEEDED";
    amount: string;
    cardLast4: string;
    paidAt: string;
  };
  confirmationUrl: string;
}

export interface CustomerBookingSummary {
  reference: string;
  status: "CONFIRMED" | "CHECKED_IN" | "CHECKED_OUT" | "CANCELLED" | "NO_SHOW";
  room: {
    number: string;
    category: string;
    floor: number;
  };
  customer: {
    name: string;
    mobile: string | null;
  };
  leadGuest: {
    name: string;
    mobile: string;
  };
  checkIn: string;
  checkOut: string;
  nights: number;
  guests: number;
  nightlyPrice: string;
  totalAmount: string;
  confirmedAt: string;
}

export const getBookingQuote = async (
  details: BookingDetails,
): Promise<BookingQuoteResponse> => {
  const response = await api.post<BookingQuoteResponse>(
    "/bookings/quote",
    details,
  );

  return response.data;
};

export const createBooking = async (
  details: CreateBookingRequest,
  idempotencyKey: string,
): Promise<BookingConfirmation> => {
  const response = await api.post<BookingConfirmation>("/bookings", details, {
    headers: {
      "Idempotency-Key": idempotencyKey,
    },
  });

  return response.data;
};

export const getMyBookings = async (): Promise<CustomerBookingSummary[]> => {
  const response = await api.get<CustomerBookingSummary[]>("/bookings");
  return response.data;
};

export const bookingErrorMessage = (
  error: unknown,
  fallback: string,
): string => {
  if (!axios.isAxiosError(error)) {
    return fallback;
  }

  const message = error.response?.data?.message;

  if (Array.isArray(message)) {
    return message.join(" ");
  }

  if (typeof message === "string" && message.length > 0) {
    return message;
  }

  return fallback;
};
