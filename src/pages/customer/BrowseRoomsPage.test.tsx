import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { searchAvailability } from "../../services/availabilityService";
import {
  getNextDateInputValue,
  getTodayDateInputValue,
} from "../../utils/date";
import BrowseRoomsPage from "./BrowseRoomsPage";

jest.mock("../../services/availabilityService", () => ({
  searchAvailability: jest.fn(),
  availabilityErrorMessage: (_error: unknown, fallback: string) => fallback,
}));

function renderPage(entry = "/rooms") {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[entry]}>
        <BrowseRoomsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("BrowseRoomsPage", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("shows the room types before a search", async () => {
    renderPage();

    expect(
      await screen.findByRole("heading", { name: "Standard Room" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Deluxe Room" }),
    ).toBeInTheDocument();
    expect(searchAvailability).not.toHaveBeenCalled();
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

    renderPage(`/rooms?checkIn=${checkIn}&checkOut=${checkOut}&guests=2`);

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
});
