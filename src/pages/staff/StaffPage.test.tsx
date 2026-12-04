import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import StaffPage from "./StaffPage";

const { getHotelSettings } = vi.hoisted(() => ({
  getHotelSettings: vi.fn(),
}));

vi.mock("../../hooks/useAuth", () => ({
  useAuth: () => ({
    user: { fullName: "Amina Rahman", role: "RECEPTIONIST" },
  }),
}));

vi.mock("../../services/hotelSettingsService", () => ({
  getHotelSettings,
}));

const hotelSettings = {
  id: 1,
  name: "GrandStay Hotel",
  address: "12 Gulshan Avenue, Dhaka 1212",
  phone: "+8801700000000",
  email: "info@grandstay.example",
  checkinTime: "15:30",
  checkoutTime: "11:45",
  timezone: "Asia/Dhaka",
};

function renderPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  return render(
    <MemoryRouter>
      <QueryClientProvider client={queryClient}>
        <StaffPage />
      </QueryClientProvider>
    </MemoryRouter>,
  );
}

describe("StaffPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getHotelSettings.mockResolvedValue(hotelSettings);
  });

  it("shows check-in and check-out policies from hotel settings", async () => {
    renderPage();

    expect(
      await screen.findByText("Standard check-in time: 3:30 PM"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Standard check-out time: 11:45 AM"),
    ).toBeInTheDocument();
  });

  it("shows an explicit message if hotel settings cannot be loaded", async () => {
    getHotelSettings.mockRejectedValue(new Error("network failure"));
    renderPage();

    expect(await screen.findAllByText("Policy time unavailable.")).toHaveLength(
      2,
    );
  });

  it("does not crash when the settings response has no policy times", async () => {
    getHotelSettings.mockResolvedValue({
      message: "Hotel settings endpoint skeleton",
      access: "public",
    });
    renderPage();

    expect(await screen.findAllByText("Policy time unavailable.")).toHaveLength(
      2,
    );
    expect(
      screen.getByRole("heading", { name: "Welcome Back, Amina!" }),
    ).toBeInTheDocument();
  });
});
