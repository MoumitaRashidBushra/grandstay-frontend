import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import CustomerLayout from "./CustomerLayout";

jest.mock("../hooks/useAuth", () => ({
  useAuth: () => ({
    user: { fullName: "Amina Rahman", role: "CUSTOMER" },
  }),
}));

jest.mock("../hooks/useLogout", () => ({
  useLogout: () => ({
    handleLogout: jest.fn(),
    isLoggingOut: false,
  }),
}));

describe("CustomerLayout", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("opens and closes accessible navigation without showing inactive notifications", () => {
    render(
      <MemoryRouter>
        <CustomerLayout />
      </MemoryRouter>,
    );

    const navigation = screen.getByRole("complementary", {
      name: "Customer navigation",
    });
    const openButton = screen.getByRole("button", { name: "Open sidebar" });

    expect(openButton).toHaveAttribute("aria-controls", "customer-navigation");
    expect(openButton).toHaveAttribute("aria-expanded", "false");
    expect(
      screen.queryByRole("button", { name: "Notifications" }),
    ).not.toBeInTheDocument();

    fireEvent.click(openButton);

    expect(openButton).toHaveAttribute("aria-expanded", "true");
    expect(navigation).toHaveAttribute("id", "customer-navigation");
    expect(
      screen.getByRole("button", { name: "Close navigation" }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Close navigation" }));

    expect(openButton).toHaveAttribute("aria-expanded", "false");
  });
});
