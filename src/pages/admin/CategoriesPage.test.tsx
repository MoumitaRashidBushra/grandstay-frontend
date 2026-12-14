import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  createCategory,
  deleteCategory,
  listCategories,
  listRooms,
  updateCategory,
} from "../../services/roomCatalogService";
import CategoriesPage from "./CategoriesPage";

jest.mock("sweetalert2", () => ({
  __esModule: true,
  default: {
    fire: jest.fn().mockResolvedValue({ isConfirmed: true }),
  },
}));

jest.mock("../../services/roomCatalogService", () => {
  const actual = jest.requireActual("../../services/roomCatalogService");

  return {
    ...actual,
    listCategories: jest.fn(),
    listRooms: jest.fn(),
    createCategory: jest.fn(),
    updateCategory: jest.fn(),
    deleteCategory: jest.fn(),
  };
});

const categories = [
  {
    id: 1,
    name: "Standard",
    nightlyPrice: "2500.00",
    capacity: 2,
    description: "A comfortable and practical stay.",
    facilities: ["Free Wi-Fi"],
    updatedAt: "2026-12-01T00:00:00.000Z",
  },
  {
    id: 2,
    name: "Deluxe",
    nightlyPrice: "4000.00",
    capacity: 3,
    description: "An enhanced room experience.",
    facilities: ["Coffee"],
    updatedAt: "2026-12-01T00:00:00.000Z",
  },
];

const rooms = [
  {
    id: 10,
    number: "101",
    categoryId: 1,
    floor: 1,
    status: "AVAILABLE" as const,
    statusNote: null,
    bookingCount: 2,
    occupied: true,
    category: {
      id: 1,
      name: "Standard",
      nightlyPrice: "2500.00",
      capacity: 2,
    },
  },
  {
    id: 11,
    number: "102",
    categoryId: 1,
    floor: 1,
    status: "AVAILABLE" as const,
    statusNote: null,
    bookingCount: 0,
    occupied: false,
    category: {
      id: 1,
      name: "Standard",
      nightlyPrice: "2500.00",
      capacity: 2,
    },
  },
];

function renderPage() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  return render(
    <QueryClientProvider client={client}>
      <CategoriesPage />
    </QueryClientProvider>,
  );
}

describe("CategoriesPage", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(listCategories).mockResolvedValue(categories);
    jest.mocked(listRooms).mockResolvedValue(rooms);
    jest.mocked(createCategory).mockResolvedValue({
      ...categories[0],
      id: 4,
      name: "Family",
    });
    jest.mocked(updateCategory).mockResolvedValue({
      ...categories[0],
      nightlyPrice: "2800.00",
    });
    jest.mocked(deleteCategory).mockResolvedValue({
      message: "Room category deleted successfully",
      id: 2,
    });
  });

  it("lists categories and room counts", async () => {
    renderPage();

    expect(
      await screen.findByRole("heading", { name: "Standard" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Deluxe" })).toBeInTheDocument();
    expect(
      screen.getByText(
        "Showing 2 of 2 categories. Price changes apply to new bookings only.",
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Total Rooms").closest("div")?.parentElement,
    ).toHaveTextContent("2");
  });

  it("adds a category", async () => {
    const user = userEvent.setup();
    renderPage();

    await screen.findByRole("heading", { name: "Standard" });
    await user.click(screen.getByRole("button", { name: "Add Category" }));
    await user.type(screen.getByLabelText("Category name"), "Family");
    await user.type(screen.getByLabelText("Price per night"), "5500");
    await user.type(screen.getByLabelText("Guest capacity"), "4");
    await user.type(screen.getByLabelText("Description"), "A family room.");
    await user.type(
      screen.getByLabelText("Room highlights"),
      "Wi-Fi, Breakfast",
    );
    await user.click(screen.getByRole("button", { name: "Create category" }));

    await waitFor(() => {
      expect(createCategory).toHaveBeenCalledWith({
        name: "Family",
        nightlyPrice: 5500,
        capacity: 4,
        description: "A family room.",
        facilities: ["Wi-Fi", "Breakfast"],
      });
    });
  });

  it("edits the nightly price without sending unchanged fields", async () => {
    const user = userEvent.setup();
    renderPage();

    await screen.findByRole("heading", { name: "Standard" });
    await user.click(screen.getByRole("button", { name: "Edit Standard" }));
    expect(
      screen.getByText(
        /Reservations already confirmed keep their original nightly rate/,
      ),
    ).toBeInTheDocument();

    const price = screen.getByLabelText("Price per night");
    await user.clear(price);
    await user.type(price, "2800");
    await user.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() => {
      expect(updateCategory).toHaveBeenCalledWith({
        categoryId: 1,
        nightlyPrice: 2800,
      });
    });
  });

  it("deletes a category with no rooms and keeps one that still has a room", async () => {
    const user = userEvent.setup();
    jest.mocked(listCategories).mockResolvedValue([
      ...categories,
      {
        id: 3,
        name: "Family",
        nightlyPrice: "5500.00",
        capacity: 4,
        description: "A family room.",
        facilities: [],
        updatedAt: "2026-12-01T00:00:00.000Z",
      },
    ]);
    jest.mocked(listRooms).mockResolvedValue([
      ...rooms,
      {
        id: 12,
        number: "301",
        categoryId: 3,
        floor: 3,
        status: "AVAILABLE",
        statusNote: null,
        bookingCount: 0,
        occupied: false,
        category: {
          id: 3,
          name: "Family",
          nightlyPrice: "5500.00",
          capacity: 4,
        },
      },
    ]);
    renderPage();

    const deleteDeluxe = await screen.findAllByRole("button", {
      name: "Delete Deluxe",
    });
    expect(deleteDeluxe[0]).toBeEnabled();
    const deleteFamily = screen.getAllByRole("button", {
      name: "Delete Family",
    })[0];
    expect(deleteFamily).toBeDisabled();
    expect(deleteFamily).toHaveAttribute(
      "title",
      "This category has rooms, so it cannot be deleted.",
    );
    expect(
      screen.getAllByRole("button", { name: "Delete Standard" })[0],
    ).toBeDisabled();

    await user.click(deleteDeluxe[0]);

    await waitFor(() => {
      expect(deleteCategory).toHaveBeenCalledWith(2);
    });
  });
});
