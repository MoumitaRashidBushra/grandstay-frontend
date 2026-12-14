import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Swal from "sweetalert2";
import {
  createRoom,
  deleteRoom,
  listCategories,
  listRooms,
  updateRoom,
  updateRoomStatus,
} from "../../services/roomCatalogService";
import RoomsPage from "./RoomsPage";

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
    createRoom: jest.fn(),
    updateRoom: jest.fn(),
    updateRoomStatus: jest.fn(),
    deleteRoom: jest.fn(),
  };
});

const categories = [
  {
    id: 1,
    name: "Standard",
    nightlyPrice: "2500.00",
    capacity: 2,
    description: "A comfortable stay.",
    facilities: ["Wi-Fi"],
    updatedAt: "2026-12-01T00:00:00.000Z",
  },
  {
    id: 2,
    name: "Deluxe",
    nightlyPrice: "4000.00",
    capacity: 3,
    description: "Extra space.",
    facilities: ["Coffee"],
    updatedAt: "2026-12-01T00:00:00.000Z",
  },
];

const standardCategory = {
  id: 1,
  name: "Standard",
  nightlyPrice: "2500.00",
  capacity: 2,
};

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
    category: standardCategory,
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
    category: standardCategory,
  },
];

function renderPage() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  return render(
    <QueryClientProvider client={client}>
      <RoomsPage />
    </QueryClientProvider>,
  );
}

describe("RoomsPage", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(listCategories).mockResolvedValue(categories);
    jest.mocked(listRooms).mockResolvedValue(rooms);
    jest.mocked(createRoom).mockResolvedValue(rooms[1]);
    jest.mocked(updateRoom).mockResolvedValue(rooms[1]);
    jest.mocked(updateRoomStatus).mockResolvedValue({
      ...rooms[1],
      status: "MAINTENANCE",
    });
    jest.mocked(deleteRoom).mockResolvedValue({
      message: "Room deleted successfully",
      id: 11,
    });
  });

  it("lists rooms and filters occupied stays", async () => {
    const user = userEvent.setup();
    renderPage();

    expect(await screen.findByText("101")).toBeInTheDocument();
    expect(screen.getByText("102")).toBeInTheDocument();
    expect(screen.getAllByText("Floor 1")).toHaveLength(2);
    expect(
      screen.getByText("Occupied Rooms").parentElement?.parentElement,
    ).toHaveTextContent("1");

    await user.selectOptions(screen.getByLabelText("Room Status"), "OCCUPIED");

    expect(screen.getByText("101")).toBeInTheDocument();
    expect(screen.queryByText("102")).not.toBeInTheDocument();
  });

  it("adds a room", async () => {
    const user = userEvent.setup();
    renderPage();

    await screen.findByText("101");
    await user.click(screen.getByRole("button", { name: "Add New Room" }));
    await user.type(screen.getByLabelText("Room number"), "515");
    await user.type(screen.getByLabelText("Floor"), "5");
    await user.selectOptions(screen.getByLabelText("Category"), "2");
    await user.click(screen.getByRole("button", { name: "Create room" }));

    await waitFor(() => {
      expect(createRoom).toHaveBeenCalledWith({
        number: "515",
        categoryId: 2,
        floor: 5,
      });
    });
  });

  it("keeps the category of a booked room and updates an open room", async () => {
    const user = userEvent.setup();
    renderPage();

    await screen.findByText("101");
    await user.click(screen.getByRole("button", { name: "Edit room 101" }));
    expect(screen.getByLabelText("Category")).toBeDisabled();
    expect(screen.getByText(/its category cannot change/i)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Cancel" }));

    await user.click(screen.getByRole("button", { name: "Edit room 102" }));
    const floor = screen.getByLabelText("Floor");
    await user.clear(floor);
    await user.type(floor, "2");
    await user.selectOptions(screen.getByLabelText("Status"), "MAINTENANCE");
    await user.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() => {
      expect(updateRoom).toHaveBeenCalledWith(11, { floor: 2 });
      expect(updateRoomStatus).toHaveBeenCalledWith(11, {
        status: "MAINTENANCE",
      });
    });
    expect(Swal.fire).not.toHaveBeenCalled();
  });

  it("warns about preserved bookings when maintenance affects future stays", async () => {
    const user = userEvent.setup();
    jest.mocked(updateRoomStatus).mockResolvedValue({
      ...rooms[1],
      status: "MAINTENANCE",
      warnings: {
        futureConfirmedBookings: [
          {
            reference: "GS-261210-00001",
            leadGuestName: "Test Guest",
            checkIn: "2027-01-10T00:00:00.000Z",
            checkOut: "2027-01-12T00:00:00.000Z",
          },
        ],
      },
    });
    renderPage();

    await screen.findByText("102");
    await user.click(screen.getByRole("button", { name: "Edit room 102" }));
    await user.selectOptions(screen.getByLabelText("Status"), "MAINTENANCE");
    await user.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() => {
      expect(Swal.fire).toHaveBeenCalledWith(
        expect.objectContaining({
          icon: "warning",
          title: "Room 102 is in maintenance",
          html: expect.stringContaining("Existing bookings are preserved."),
        }),
      );
    });

    const warning = jest.mocked(Swal.fire).mock.calls.at(-1)?.[0] as {
      html?: string;
    };
    expect(warning.html).toContain("GS-261210-00001");
    expect(warning.html).toContain("Test Guest");
    expect(warning.html).toContain("10 Jan 2027");
    expect(warning.html).toContain("12 Jan 2027");
    expect(warning.html).toContain("Check-in");
    expect(warning.html).toContain("Check-out");
  });

  it("skips the booking warning when maintenance affects no stays", async () => {
    const user = userEvent.setup();
    jest.mocked(updateRoomStatus).mockResolvedValue({
      ...rooms[1],
      status: "MAINTENANCE",
      warnings: { futureConfirmedBookings: [] },
    });
    renderPage();

    await screen.findByText("102");
    await user.click(screen.getByRole("button", { name: "Edit room 102" }));
    await user.selectOptions(screen.getByLabelText("Status"), "MAINTENANCE");
    await user.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() => {
      expect(updateRoomStatus).toHaveBeenCalledWith(11, {
        status: "MAINTENANCE",
      });
    });
    expect(Swal.fire).not.toHaveBeenCalled();
  });

  it("deletes an open room and keeps a booked room", async () => {
    const user = userEvent.setup();
    renderPage();

    expect(
      await screen.findByRole("button", { name: "Delete room 102" }),
    ).toBeEnabled();
    expect(
      screen.getByRole("button", { name: "Delete room 101" }),
    ).toBeDisabled();

    await user.click(screen.getByRole("button", { name: "Delete room 102" }));

    await waitFor(() => {
      expect(deleteRoom).toHaveBeenCalledWith(11);
    });
  });

  it("keeps an available room that has any booking", async () => {
    jest.mocked(listRooms).mockResolvedValue([
      {
        ...rooms[1],
        id: 12,
        number: "103",
        status: "AVAILABLE",
        bookingCount: 4,
        occupied: false,
      },
    ]);
    renderPage();

    const remove = await screen.findByRole("button", {
      name: "Delete room 103",
    });
    expect(remove).toBeDisabled();
    expect(remove).toHaveAttribute(
      "title",
      "This room has bookings, so it cannot be deleted. Retire it instead.",
    );
    expect(deleteRoom).not.toHaveBeenCalled();
  });

  it("pages the inventory from 1 to 20", async () => {
    const user = userEvent.setup();
    jest.mocked(listRooms).mockResolvedValue(
      Array.from({ length: 21 }, (_, index) => ({
        ...rooms[1],
        id: index + 1,
        number: String(100 + index),
        bookingCount: 0,
        occupied: false,
      })),
    );
    renderPage();

    expect(await screen.findByText("100")).toBeInTheDocument();
    expect(screen.getByText("119")).toBeInTheDocument();
    expect(screen.queryByText("120")).not.toBeInTheDocument();
    expect(screen.getByText("Showing 1–20 of 21 rooms")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Page 2" }));

    expect(screen.getByText("120")).toBeInTheDocument();
    expect(screen.queryByText("100")).not.toBeInTheDocument();
    expect(screen.getByText("Showing 21–21 of 21 rooms")).toBeInTheDocument();
  });
});
