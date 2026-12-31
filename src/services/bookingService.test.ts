
import api from "./api";
import {
  bookingErrorMessage,
  createBooking,
  getBookingQuote,
  type BookingConfirmation,
  type BookingDetails,
  type BookingQuoteResponse,
  type CreateBookingRequest,
} from "./bookingService";

jest.mock("./api", () => ({
  __esModule: true,
  default: {
    post: jest.fn(),
  },
}));

const mockedPost = jest.mocked(api.post);

const createAxiosError = (response?: {
  data?: { message?: string | string[] };
  status?: number;
}) =>
  Object.assign(new Error("Request failed"), {
    isAxiosError: true,
    response,
  });

describe("bookingService", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  const bookingDetails: BookingDetails = {
    categoryId: 1,
    checkIn: "2027-01-10",
    checkOut: "2027-01-12",
    guests: 2,
    leadGuest: {
      name: "Test Customer",
      mobile: "01712345678",
    },
  };

  const quote: BookingQuoteResponse = {
    categoryId: 1,
    category: "Deluxe",
    checkIn: "2027-01-10",
    checkOut: "2027-01-12",
    nights: 2,
    guests: 2,
    leadGuest: bookingDetails.leadGuest,
    nightlyPrice: "3500.00",
    total: "7000.00",
  };

  describe("getBookingQuote", () => {
    it("requests a booking quote and returns the response data", async () => {
      mockedPost.mockResolvedValueOnce({ data: quote } as never);

      const result = await getBookingQuote(bookingDetails);

      expect(mockedPost).toHaveBeenCalledWith(
        "/bookings/quote",
        bookingDetails,
      );
      expect(result).toEqual(quote);
    });
  });

  describe("createBooking", () => {
    const bookingRequest: CreateBookingRequest = {
      ...bookingDetails,
      payment: {
        cardNumber: "4242424242424242",
        expiry: "12/28",
        cvc: "123",
        expectedTotal: "7000.00",
      },
    };

    const confirmation: BookingConfirmation = {
      reference: "GS-270110-12345",
      status: "CONFIRMED",
      room: {
        number: "201",
        category: "Deluxe",
        floor: 2,
      },
      checkIn: "2027-01-10",
      checkOut: "2027-01-12",
      nights: 2,
      guests: 2,
      nightlyPrice: "3500.00",
      total: "7000.00",
      payment: {
        status: "SUCCEEDED",
        amount: "7000.00",
        cardLast4: "4242",
        paidAt: "2027-01-01T10:00:00.000Z",
      },
      confirmationUrl: "/api/v1/bookings/GS-270110-12345/confirmation.pdf",
    };

    it("creates a booking with the idempotency key and returns confirmation", async () => {
      mockedPost.mockResolvedValueOnce({ data: confirmation } as never);

      const idempotencyKey = "test-idempotency-key";

      const result = await createBooking(bookingRequest, idempotencyKey);

      expect(mockedPost).toHaveBeenCalledWith(
        "/bookings",
        bookingRequest,
        {
          headers: {
            "Idempotency-Key": idempotencyKey,
          },
        },
      );
      expect(result).toEqual(confirmation);
    });
  });

  describe("bookingErrorMessage", () => {
    const fallback = "Could not complete your booking.";

    it("displays backend validation messages", () => {
      const error = createAxiosError({
        data: {
          message: ["Invalid guest details", "Invalid payment details"],
        },
        status: 400,
      });

      expect(bookingErrorMessage(error, fallback)).toBe(
        "Invalid guest details Invalid payment details",
      );
    });

    it("displays a backend HTTP error message", () => {
      const error = createAxiosError({
        data: {
          message: "The room is no longer available.",
        },
        status: 409,
      });

      expect(bookingErrorMessage(error, fallback)).toBe(
        "The room is no longer available.",
      );
    });

    it("uses the fallback when the backend response has no message", () => {
      const error = createAxiosError({
        data: {},
        status: 500,
      });

      expect(bookingErrorMessage(error, fallback)).toBe(fallback);
    });

    it("uses the fallback for non-Axios errors", () => {
      const error = new Error("Unexpected application error");

      expect(bookingErrorMessage(error, fallback)).toBe(fallback);
    });
  });
});
