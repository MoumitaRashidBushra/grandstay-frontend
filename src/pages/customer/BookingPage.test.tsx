import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

import { useAuth } from "../../hooks/useAuth";
import { createBooking, getBookingQuote } from "../../services/bookingService";
import { getCategory } from "../../services/roomCatalogService";
import {
  getNextDateInputValue,
  getTodayDateInputValue,
} from "../../utils/date";
import api from "../../services/api";
import BookingPage from "./BookingPage";
import { ErrorModalProvider } from "../../context/ErrorModalContext";

jest.mock("../../hooks/useAuth", () => ({
  useAuth: jest.fn(),
}));

jest.mock("../../services/bookingService", () => ({
  bookingErrorMessage: (_error: unknown, fallback: string) => fallback,
  createBooking: jest.fn(),
  getBookingQuote: jest.fn(),
}));

jest.mock("../../services/roomCatalogService", () => ({
  formatTaka: (value: string | number) =>
    `৳${Number(value).toLocaleString("en-US")}`,
  getCategory: jest.fn(),
}));

jest.mock("../../services/api", () => ({
  __esModule: true,
  default: {
    get: jest.fn(),
  },
}));

jest.mock("sonner", () => ({
  toast: {
    success: jest.fn(),
    error: jest.fn(),
  },
}));

const checkIn = getNextDateInputValue(getTodayDateInputValue());
const checkOut = getNextDateInputValue(checkIn);

const category = {
  id: 3,
  name: "Suite",
  nightlyPrice: "7000.00",
  capacity: 4,
  description: "A spacious room.",
  facilities: ["Wi-Fi", "Air conditioning"],
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const quote = {
  categoryId: 3,
  category: "Suite",
  checkIn,
  checkOut,
  nights: 1,
  guests: 2,
  leadGuest: {
    name: "Test Customer",
    mobile: "01712345678",
  },
  nightlyPrice: "7000.00",
  total: "7000.00",
};

const confirmation = {
  reference: "GS-261231-12345",
  status: "CONFIRMED" as const,
  room: {
    number: "305",
    category: "Suite",
    floor: 3,
  },
  checkIn,
  checkOut,
  nights: 1,
  guests: 2,
  nightlyPrice: "7000.00",
  total: "7000.00",
  payment: {
    status: "SUCCEEDED" as const,
    amount: "7000.00",
    cardLast4: "4242",
    paidAt: "2026-12-31T10:00:00.000Z",
  },
  confirmationUrl: "/api/v1/bookings/GS-261231-12345/confirmation.pdf",
};

const validEntry = `/customer/booking/new?categoryId=3&checkIn=${checkIn}&checkOut=${checkOut}&guests=2`;

function renderPage(entry = validEntry) {
  const client = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
    },
  });

  return render(
    <ErrorModalProvider>
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={[entry]}>
          <BookingPage />
        </MemoryRouter>
      </QueryClientProvider>
    </ErrorModalProvider>,
  );
}

async function generateQuote() {
  fireEvent.click(screen.getByRole("button", { name: /get booking quote/i }));

  expect(
    await screen.findByRole("heading", {
      name: "2. Server-calculated quote",
    }),
  ).toBeInTheDocument();
}

async function fillPaymentDetails() {
  fireEvent.change(screen.getByLabelText("Test card number"), {
    target: { value: "4242 4242 4242 4242" },
  });

  fireEvent.change(screen.getByLabelText("Expiry (MM/YY)"), {
    target: { value: "12/29" },
  });

  fireEvent.change(screen.getByLabelText("CVC"), {
    target: { value: "123" },
  });
}

describe("BookingPage", () => {
  beforeEach(() => {
    jest.clearAllMocks();

    jest.mocked(useAuth).mockReturnValue({
      user: {
        id: "customer-1",
        fullName: "Test Customer",
        email: "customer@example.com",
        mobile: "01712345678",
        role: "CUSTOMER",
        mustResetPw: false,
      },
    } as ReturnType<typeof useAuth>);

    jest.mocked(getCategory).mockResolvedValue(category);
    jest.mocked(getBookingQuote).mockResolvedValue(quote);
    jest.mocked(createBooking).mockResolvedValue(confirmation);
  });

  it("loads the selected category and displays booking details", async () => {
    renderPage();

    expect(
      await screen.findByRole("heading", {
        name: "Booking details",
      }),
    ).toBeInTheDocument();

    expect(screen.getByText("Suite")).toBeInTheDocument();
    expect(screen.getByText("4 guests")).toBeInTheDocument();
    expect(screen.getByText(checkIn)).toBeInTheDocument();
    expect(screen.getByText(checkOut)).toBeInTheDocument();

    expect(getCategory).toHaveBeenCalledWith(3);
  });

  it("shows a loading message while the category is loading", () => {
    jest.mocked(getCategory).mockReturnValue(new Promise(() => {}));

    renderPage();

    expect(
      screen.getByRole("heading", {
        name: "Loading booking details",
      }),
    ).toBeInTheDocument();
  });

  it("shows an error message when the category cannot be loaded", async () => {
    jest.mocked(getCategory).mockRejectedValue(new Error("API error"));

    renderPage();

    expect(
      await screen.findByRole("heading", {
        name: "Room details unavailable",
      }),
    ).toBeInTheDocument();

    expect(await screen.findByRole("alertdialog")).toHaveTextContent(
      "We couldn't retrieve the selected room category.",
    );
    expect(
      screen.getByRole("button", { name: "Try again" }),
    ).toBeInTheDocument();
  });

  it("rejects an invalid category ID", () => {
    renderPage(
      `/customer/booking/new?categoryId=0&checkIn=${checkIn}&checkOut=${checkOut}&guests=2`,
    );

    expect(
      screen.getByRole("heading", {
        name: "Invalid booking details",
      }),
    ).toBeInTheDocument();

    expect(screen.getByText(/invalid room category/i)).toBeInTheDocument();

    expect(getCategory).not.toHaveBeenCalled();
  });

  it("rejects a past check-in date", () => {
    renderPage(
      `/customer/booking/new?categoryId=3&checkIn=2020-01-01&checkOut=2020-01-02&guests=2`,
    );

    expect(
      screen.getByText("Check-in must be today or a future date."),
    ).toBeInTheDocument();

    expect(getCategory).not.toHaveBeenCalled();
  });

  it("rejects check-out on or before check-in", () => {
    renderPage(
      `/customer/booking/new?categoryId=3&checkIn=${checkIn}&checkOut=${checkIn}&guests=2`,
    );

    expect(
      screen.getByText("Check-out must be after check-in."),
    ).toBeInTheDocument();

    expect(getCategory).not.toHaveBeenCalled();
  });

  it("rejects a stay longer than 30 nights", () => {
    let longCheckOut = checkIn;

    for (let day = 0; day < 31; day += 1) {
      longCheckOut = getNextDateInputValue(longCheckOut);
    }

    renderPage(
      `/customer/booking/new?categoryId=3&checkIn=${checkIn}&checkOut=${longCheckOut}&guests=2`,
    );

    expect(
      screen.getByText("A booking cannot exceed 30 nights."),
    ).toBeInTheDocument();

    expect(getCategory).not.toHaveBeenCalled();
  });

  it("rejects a guest count below one", () => {
    renderPage(
      `/customer/booking/new?categoryId=3&checkIn=${checkIn}&checkOut=${checkOut}&guests=0`,
    );

    expect(
      screen.getByText("Guest count must be at least one."),
    ).toBeInTheDocument();

    expect(getCategory).not.toHaveBeenCalled();
  });

  it("shows an error when the requested guests exceed category capacity", async () => {
    renderPage(
      `/customer/booking/new?categoryId=3&checkIn=${checkIn}&checkOut=${checkOut}&guests=5`,
    );

    expect(
      await screen.findByRole("heading", {
        name: "Guest limit exceeded",
      }),
    ).toBeInTheDocument();

    expect(
      screen.getByText(/accommodates up to 4 guests/i),
    ).toBeInTheDocument();
  });

  it("prefills lead guest information from the authenticated user", async () => {
    renderPage();

    await screen.findByRole("heading", {
      name: "Booking details",
    });

    expect(screen.getByLabelText("Lead guest name")).toHaveValue(
      "Test Customer",
    );

    expect(screen.getByLabelText("Mobile number")).toHaveValue("01712345678");
  });

  it("does not generate a quote when guest information is invalid", async () => {
    renderPage();

    await screen.findByRole("heading", {
      name: "Booking details",
    });

    fireEvent.change(screen.getByLabelText("Mobile number"), {
      target: { value: "12345" },
    });

    expect(
      screen.getByRole("button", { name: /get booking quote/i }),
    ).toBeDisabled();

    expect(getBookingQuote).not.toHaveBeenCalled();
  });

  it("generates a quote using the booking details and lead guest information", async () => {
    renderPage();

    await screen.findByRole("heading", {
      name: "Booking details",
    });

    await generateQuote();

    expect(getBookingQuote).toHaveBeenCalledWith({
      categoryId: 3,
      checkIn,
      checkOut,
      guests: 2,
      leadGuest: {
        name: "Test Customer",
        mobile: "01712345678",
      },
    });

    expect(screen.getAllByText("৳7,000 BDT").length).toBeGreaterThanOrEqual(2);

    expect(
      screen.getByRole("heading", {
        name: "3. Simulated payment",
      }),
    ).toBeInTheDocument();
  });

  it("shows a friendly error when quote generation fails", async () => {
    jest
      .mocked(getBookingQuote)
      .mockRejectedValue(new Error("Quote API error"));

    renderPage();

    await screen.findByRole("heading", {
      name: "Booking details",
    });

    fireEvent.click(screen.getByRole("button", { name: /get booking quote/i }));

    expect(await screen.findByRole("alertdialog")).toHaveTextContent(
      "Unable to calculate your booking total. Please try again.",
    );

    expect(createBooking).not.toHaveBeenCalled();
  });

  it("does not allow payment before a quote is generated", async () => {
    renderPage();

    await screen.findByRole("heading", {
      name: "Booking details",
    });

    expect(
      screen.queryByRole("button", { name: /pay .* and confirm booking/i }),
    ).not.toBeInTheDocument();

    expect(createBooking).not.toHaveBeenCalled();
  });

  it("requires valid payment details before booking", async () => {
    renderPage();

    await screen.findByRole("heading", {
      name: "Booking details",
    });

    await generateQuote();

    expect(
      screen.getByRole("button", { name: /pay .* and confirm booking/i }),
    ).toBeDisabled();

    expect(createBooking).not.toHaveBeenCalled();
  });

  it("creates a booking with the server quote total and idempotency key", async () => {
    Object.defineProperty(crypto, "randomUUID", {
      configurable: true,
      value: jest.fn().mockReturnValue("123e4567-e89b-42d3-a456-426614174000"),
    });

    renderPage();

    await screen.findByRole("heading", {
      name: "Booking details",
    });

    await generateQuote();
    await fillPaymentDetails();

    fireEvent.click(
      screen.getByRole("button", {
        name: /pay .* and confirm booking/i,
      }),
    );

    expect(
      await screen.findByRole("heading", {
        name: "Booking confirmed",
      }),
    ).toBeInTheDocument();

    expect(createBooking).toHaveBeenCalledWith(
      {
        categoryId: 3,
        checkIn,
        checkOut,
        guests: 2,
        leadGuest: {
          name: "Test Customer",
          mobile: "01712345678",
        },
        payment: {
          cardNumber: "4242424242424242",
          expiry: "12/29",
          cvc: "123",
          expectedTotal: "7000.00",
        },
      },
      "123e4567-e89b-42d3-a456-426614174000",
    );

    expect(screen.getByText("GS-261231-12345")).toBeInTheDocument();

    expect(screen.getByText("305 · Suite")).toBeInTheDocument();
    expect(screen.getByText("Paid · **** 4242")).toBeInTheDocument();
  });

  it("shows an error when booking creation fails", async () => {
    jest.mocked(createBooking).mockRejectedValue(new Error("Payment failed"));

    renderPage();

    await screen.findByRole("heading", {
      name: "Booking details",
    });

    await generateQuote();
    await fillPaymentDetails();

    fireEvent.click(
      screen.getByRole("button", {
        name: /pay .* and confirm booking/i,
      }),
    );

    expect(await screen.findByRole("alertdialog")).toHaveTextContent(
      "Unable to complete your booking. Please try again.",
    );

    expect(
      screen.queryByRole("heading", {
        name: "Booking confirmed",
      }),
    ).not.toBeInTheDocument();
  });

  it("downloads the booking confirmation PDF", async () => {
    const blob = new Blob(["test PDF"], {
      type: "application/pdf",
    });

    jest.mocked(api.get).mockResolvedValue({
      data: blob,
    });

    const createObjectURL = jest.fn().mockReturnValue("blob:test-pdf");
    const revokeObjectURL = jest.fn();

    Object.defineProperty(URL, "createObjectURL", {
      configurable: true,
      value: createObjectURL,
    });

    Object.defineProperty(URL, "revokeObjectURL", {
      configurable: true,
      value: revokeObjectURL,
    });

    const clickSpy = jest
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => {});

    renderPage();

    await screen.findByRole("heading", {
      name: "Booking details",
    });

    await generateQuote();
    await fillPaymentDetails();

    fireEvent.click(
      screen.getByRole("button", {
        name: /pay .* and confirm booking/i,
      }),
    );

    await screen.findByRole("heading", {
      name: "Booking confirmed",
    });

    fireEvent.click(
      screen.getByRole("button", {
        name: /download confirmation pdf/i,
      }),
    );

    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith(
        "/bookings/GS-261231-12345/confirmation.pdf",
        { responseType: "blob" },
      );
    });

    expect(createObjectURL).toHaveBeenCalledWith(blob);
    expect(clickSpy).toHaveBeenCalled();
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:test-pdf");

    clickSpy.mockRestore();
  });
});
