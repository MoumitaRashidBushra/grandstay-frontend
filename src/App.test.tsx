import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { MemoryRouter, useLocation } from "react-router-dom";
import App from "./App";
import HeroSection from "./components/HeroSection";
import { AuthProvider } from "./context/AuthContext";
import BrowseRoomsPage from "./pages/customer/BrowseRoomsPage";
import { ErrorModalProvider } from "./context/ErrorModalContext";

jest.mock("./services/availabilityService", () => ({
  searchAvailability: jest.fn().mockResolvedValue({
    checkIn: "2099-05-01",
    checkOut: "2099-05-03",
    guests: 3,
    nights: 2,
    categories: [],
  }),
  availabilityErrorMessage: () => "Could not search availability.",
}));

function renderWithQuery(ui: ReactNode) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  return render(
    <ErrorModalProvider>
      <QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>
    </ErrorModalProvider>,
  );
}

function CurrentUrl() {
  const location = useLocation();

  return (
    <output data-testid="current-url">
      {location.pathname}
      {location.search}
    </output>
  );
}

describe("App", () => {
  it("renders the GrandStay home page", async () => {
    const queryClient = new QueryClient({
      defaultOptions: {
        queries: {
          retry: false,
        },
      },
    });

    render(
      <ErrorModalProvider>
        <QueryClientProvider client={queryClient}>
          <AuthProvider>
            <App />
          </AuthProvider>
        </QueryClientProvider>
      </ErrorModalProvider>,
    );

    expect(
      await screen.findByRole("heading", {
        name: /a stay that feels\s*like yours/i,
      }),
    ).toBeInTheDocument();
  });

  it("requires checkout to be after check-in on the home page", () => {
    render(
      <MemoryRouter>
        <HeroSection />
      </MemoryRouter>,
    );

    const checkIn = screen.getByLabelText("Check-in");
    const checkOut = screen.getByLabelText("Check-out");

    fireEvent.change(checkIn, {
      target: { value: "2099-03-08" },
    });

    fireEvent.change(checkOut, {
      target: { value: "2099-03-08" },
    });

    // Changing dates should not immediately display a validation modal.
    expect(checkOut).toHaveValue("2099-03-08");
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();

    // Validation should happen when the user submits.
    fireEvent.click(screen.getByRole("button", { name: /search rooms/i }));

    expect(screen.getByRole("alertdialog")).toHaveTextContent(
      "Check-out must be after check-in",
    );

    fireEvent.click(screen.getByRole("button", { name: "Okay" }));

    // A valid checkout date should be accepted.
    fireEvent.change(checkOut, {
      target: { value: "2099-03-10" },
    });

    expect(checkOut).toHaveValue("2099-03-10");

    // Changing check-in to the checkout date clears the checkout field.
    fireEvent.change(checkIn, {
      target: { value: "2099-03-10" },
    });

    expect(checkOut).toHaveValue("");
  });

  it("sends home-page searches to the public rooms route with all search criteria", () => {
    render(
      <ErrorModalProvider>
        <MemoryRouter>
          <HeroSection />
          <CurrentUrl />
        </MemoryRouter>
      </ErrorModalProvider>,
    );

    fireEvent.change(screen.getByLabelText("Check-in"), {
      target: { value: "2099-05-01" },
    });
    fireEvent.change(screen.getByLabelText("Check-out"), {
      target: { value: "2099-05-03" },
    });
    fireEvent.change(screen.getByLabelText("Guests"), {
      target: { value: "3" },
    });
    fireEvent.click(screen.getByRole("button", { name: /search rooms/i }));

    expect(screen.getByTestId("current-url")).toHaveTextContent(
      "/rooms?checkIn=2099-05-01&checkOut=2099-05-03&guests=3",
    );
  });

  it("shows a popup when checkout is not after check-in", () => {
    renderWithQuery(
      <MemoryRouter>
        <BrowseRoomsPage />
      </MemoryRouter>,
    );

    const checkIn = screen.getByLabelText("Check-in");
    const checkOut = screen.getByLabelText("Check-out");

    fireEvent.change(checkIn, {
      target: { value: "2099-03-08" },
    });

    fireEvent.change(checkOut, {
      target: { value: "2099-03-08" },
    });

    // No modal should appear while entering dates.
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /search rooms/i }));

    expect(screen.getByRole("dialog")).toHaveTextContent(
      "Invalid Check-out Date",
    );

    expect(screen.getByRole("dialog")).toHaveTextContent(
      "Check-out must be after check-in",
    );
  });

  it("restores and updates public room-search criteria in the URL", () => {
    renderWithQuery(
      <MemoryRouter
        initialEntries={[
          "/rooms?checkIn=2099-05-01&checkOut=2099-05-03&guests=3",
        ]}
      >
        <BrowseRoomsPage />
        <CurrentUrl />
      </MemoryRouter>,
    );

    expect(screen.getByLabelText("Check-in")).toHaveValue("2099-05-01");
    expect(screen.getByLabelText("Check-out")).toHaveValue("2099-05-03");
    expect(screen.getByLabelText("Guests")).toHaveValue("3");

    fireEvent.change(screen.getByLabelText("Guests"), {
      target: { value: "4" },
    });
    fireEvent.click(screen.getByRole("button", { name: /search rooms/i }));

    expect(screen.getByTestId("current-url")).toHaveTextContent(
      "/rooms?checkIn=2099-05-01&checkOut=2099-05-03&guests=4",
    );
  });
});
