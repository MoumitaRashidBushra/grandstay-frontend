import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { searchAvailability } from "../../services/availabilityService";
import {
  getNextDateInputValue,
  getTodayDateInputValue,
} from "../../utils/date";
import BrowseRoomsPage from "./BrowseRoomsPage";
import { ErrorModalProvider } from "../../context/ErrorModalContext";

jest.mock("../../services/availabilityService", () => ({
  searchAvailability: jest.fn(),
  availabilityErrorMessage: (_error: unknown, fallback: string) => fallback,
}));

function renderPage(entry = "/rooms") {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  return render(
    <ErrorModalProvider>
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={[entry]}>
          <BrowseRoomsPage />
        </MemoryRouter>
      </QueryClientProvider>
    </ErrorModalProvider>,
  );
}

describe("BrowseRoomsPage", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("keeps search results hidden until Search Rooms is clicked", () => {
    renderPage();

    expect(
      screen.queryByRole("heading", { name: "Standard Room" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "Our Room Categories" }),
    ).not.toBeInTheDocument();
    expect(screen.getByLabelText("Guests").tagName).toBe("SELECT");
    expect(screen.getAllByRole("option")).toHaveLength(4);
    expect(searchAvailability).not.toHaveBeenCalled();
  });

  it("starts availability search only after valid criteria are submitted", async () => {
    const checkIn = getNextDateInputValue(getTodayDateInputValue());
    const checkOut = getNextDateInputValue(checkIn);
    jest.mocked(searchAvailability).mockResolvedValue({
      checkIn,
      checkOut,
      guests: 2,
      nights: 1,
      categories: [],
    });

    renderPage();
    fireEvent.change(screen.getByLabelText("Check-in"), {
      target: { value: checkIn },
    });
    fireEvent.change(screen.getByLabelText("Check-out"), {
      target: { value: checkOut },
    });
    fireEvent.change(screen.getByLabelText("Guests"), {
      target: { value: "2" },
    });

    expect(searchAvailability).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: /search rooms/i }));

    await waitFor(() =>
      expect(searchAvailability).toHaveBeenCalledWith({
        checkIn,
        checkOut,
        guests: 2,
      }),
    );
  });

  it("shows only categories the search returns, including the stay total", async () => {
    const checkIn = getNextDateInputValue(getTodayDateInputValue());
    const checkOut = getNextDateInputValue(
      getNextDateInputValue(getNextDateInputValue(checkIn)),
    );
    jest.mocked(searchAvailability).mockResolvedValue({
      checkIn,
      checkOut,
      guests: 2,
      nights: 3,
      categories: [
        {
          id: 3,
          name: "Suite",
          nightlyPrice: "7000.00",
          capacity: 4,
          description: "A spacious room.",
          facilities: ["Wi-Fi"],
          nights: 3,
          total: "21000.00",
          freeRooms: 1,
        },
      ],
    });

    renderPage();
    fireEvent.change(screen.getByLabelText("Check-in"), {
      target: { value: checkIn },
    });
    fireEvent.change(screen.getByLabelText("Check-out"), {
      target: { value: checkOut },
    });
    fireEvent.change(screen.getByLabelText("Guests"), {
      target: { value: "2" },
    });
    fireEvent.click(screen.getByRole("button", { name: /search rooms/i }));

    expect(
      await screen.findByRole("heading", { name: "Suite Room" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "Deluxe Room" }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByText("৳7,000 per night · 3 nights · ৳21,000"),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Showing rooms free for every night of this stay. Maintenance and retired rooms are not offered.",
      ),
    ).toBeInTheDocument();
    await waitFor(() => {
      expect(searchAvailability).toHaveBeenCalledWith({
        checkIn,
        checkOut,
        guests: 2,
      });
    });
  });

  it("shows a popup when the stay exceeds 30 nights", () => {
    renderPage();
    const checkIn = getNextDateInputValue(getTodayDateInputValue());
    let checkOut = checkIn;
    for (let day = 0; day < 31; day += 1)
      checkOut = getNextDateInputValue(checkOut);

    fireEvent.change(screen.getByLabelText("Check-in"), {
      target: { value: checkIn },
    });
    fireEvent.change(screen.getByLabelText("Check-out"), {
      target: { value: checkOut },
    });
    fireEvent.click(screen.getByRole("button", { name: /search rooms/i }));

    expect(screen.getByRole("dialog")).toHaveTextContent(
      "A stay can be at most 30 nights.",
    );
    expect(searchAvailability).not.toHaveBeenCalled();
  });

  it("shows a friendly empty state when the API returns no available categories", async () => {
    const checkIn = getNextDateInputValue(getTodayDateInputValue());
    const checkOut = getNextDateInputValue(checkIn);
    jest.mocked(searchAvailability).mockResolvedValue({
      checkIn,
      checkOut,
      guests: 2,
      nights: 1,
      categories: [],
    });

    renderPage();
    fireEvent.change(screen.getByLabelText("Check-in"), {
      target: { value: checkIn },
    });
    fireEvent.change(screen.getByLabelText("Check-out"), {
      target: { value: checkOut },
    });
    fireEvent.change(screen.getByLabelText("Guests"), {
      target: { value: "2" },
    });
    fireEvent.click(screen.getByRole("button", { name: /search rooms/i }));

    expect(await screen.findByRole("dialog")).toHaveTextContent(
      "No Rooms Available",
    );
    expect(screen.getByRole("dialog")).toHaveTextContent(
      "no rooms are available for the selected dates",
    );
  });

  it("shows availability API failures in the shared error modal", async () => {
    const checkIn = getNextDateInputValue(getTodayDateInputValue());
    const checkOut = getNextDateInputValue(checkIn);
    jest.mocked(searchAvailability).mockRejectedValue(new Error("API error"));

    renderPage();
    fireEvent.change(screen.getByLabelText("Check-in"), {
      target: { value: checkIn },
    });
    fireEvent.change(screen.getByLabelText("Check-out"), {
      target: { value: checkOut },
    });
    fireEvent.click(screen.getByRole("button", { name: /search rooms/i }));

    expect(await screen.findByRole("alertdialog")).toHaveTextContent(
      "Could not search availability.",
    );
    expect(
      screen.getByRole("button", { name: "Try again" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByText(
        "Checking which rooms are free for your whole stay...",
      ),
    ).not.toBeInTheDocument();

    expect(
      screen.getByRole("heading", { name: "Browse Rooms" }),
    ).toBeInTheDocument();
  });

  it("restores the submitted search when returning from room details", async () => {
    const checkIn = getNextDateInputValue(getTodayDateInputValue());
    const checkOut = getNextDateInputValue(checkIn);
    jest.mocked(searchAvailability).mockResolvedValue({
      checkIn,
      checkOut,
      guests: 2,
      nights: 1,
      categories: [
        {
          id: 3,
          name: "Suite",
          nightlyPrice: "7000.00",
          capacity: 4,
          description: "A spacious room.",
          facilities: ["Wi-Fi"],
          nights: 1,
          total: "7000.00",
          freeRooms: 1,
        },
      ],
    });

    renderPage(`/rooms?checkIn=${checkIn}&checkOut=${checkOut}&guests=2`);

    expect(
      await screen.findByRole("heading", { name: "Suite Room" }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Check-in")).toHaveValue(checkIn);
    expect(screen.getByLabelText("Check-out")).toHaveValue(checkOut);
    expect(screen.getByLabelText("Guests")).toHaveValue("2");
    await waitFor(() => expect(searchAvailability).toHaveBeenCalledTimes(1));
  });

  it("shows the check-in validation popup when searching with a past date", () => {
    renderPage();

    const pastDate = "2020-01-01";
    const checkOut = "2020-01-02";

    fireEvent.change(screen.getByLabelText("Check-in"), {
      target: { value: pastDate },
    });

    fireEvent.change(screen.getByLabelText("Check-out"), {
      target: { value: checkOut },
    });

    fireEvent.click(screen.getByRole("button", { name: /search rooms/i }));

    expect(screen.getByRole("dialog")).toHaveTextContent(
      "Check-in must be today or later",
    );
    expect(searchAvailability).not.toHaveBeenCalled();
  });

  it("shows the check-out validation popup when dates are the same", () => {
    renderPage();

    const checkIn = getNextDateInputValue(getTodayDateInputValue());

    fireEvent.change(screen.getByLabelText("Check-in"), {
      target: { value: checkIn },
    });

    fireEvent.change(screen.getByLabelText("Check-out"), {
      target: { value: checkIn },
    });

    fireEvent.click(screen.getByRole("button", { name: /search rooms/i }));

    expect(screen.getByRole("dialog")).toHaveTextContent(
      "Check-out must be after check-in",
    );
    expect(searchAvailability).not.toHaveBeenCalled();
  });
});
