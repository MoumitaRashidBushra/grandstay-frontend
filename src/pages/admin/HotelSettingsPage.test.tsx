import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import HotelSettingsPage from "./HotelSettingsPage";

const { getHotelSettings, updateHotelSettings } = vi.hoisted(() => ({
  getHotelSettings: vi.fn(),
  updateHotelSettings: vi.fn(),
}));

vi.mock("../../services/hotelSettingsService", () => ({
  getHotelSettings,
  updateHotelSettings,
}));

const hotelSettings = {
  id: 1,
  name: "GrandStay Hotel",
  address: "12 Gulshan Avenue, Dhaka 1212",
  phone: "+8801700000000",
  email: "info@grandstay.example",
  checkinTime: "14:00",
  checkoutTime: "12:00",
  timezone: "Asia/Dhaka",
};

function renderPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <HotelSettingsPage />
    </QueryClientProvider>,
  );
}

describe("HotelSettingsPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getHotelSettings.mockResolvedValue(hotelSettings);
    updateHotelSettings.mockResolvedValue(hotelSettings);
  });

  it("loads settings and saves edited details with the required timezone", async () => {
    const user = userEvent.setup();
    renderPage();

    expect(await screen.findByLabelText("Hotel Name")).toHaveValue(
      "GrandStay Hotel",
    );
    expect(screen.getByLabelText("Check-in Time")).toHaveValue("14:00");
    expect(screen.getByText("Asia/Dhaka")).toBeInTheDocument();

    await user.clear(screen.getByLabelText("Hotel Name"));
    await user.type(screen.getByLabelText("Hotel Name"), "GrandStay Dhaka");
    fireEvent.change(screen.getByLabelText("Check-in Time"), {
      target: { value: "15:30" },
    });
    await user.click(screen.getByRole("button", { name: "Save Changes" }));

    await waitFor(() => {
      expect(updateHotelSettings.mock.calls[0][0]).toEqual({
        name: "GrandStay Dhaka",
        address: hotelSettings.address,
        phone: hotelSettings.phone,
        email: hotelSettings.email,
        checkinTime: "15:30",
        checkoutTime: hotelSettings.checkoutTime,
        timezone: hotelSettings.timezone,
      });
    });

    expect(await screen.findByRole("status")).toHaveTextContent(
      "Hotel settings saved successfully.",
    );
  });

  it("shows a clear error if saving fails", async () => {
    const user = userEvent.setup();
    updateHotelSettings.mockRejectedValue(new Error("network failure"));
    renderPage();

    await screen.findByLabelText("Hotel Name");
    await user.clear(screen.getByLabelText("Hotel Name"));
    await user.type(screen.getByLabelText("Hotel Name"), "Updated Hotel");
    await user.click(screen.getByRole("button", { name: "Save Changes" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Could not save hotel settings. Please try again.",
    );
  });
});
