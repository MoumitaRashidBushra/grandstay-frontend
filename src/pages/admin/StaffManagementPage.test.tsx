import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, useLocation } from "react-router-dom";
import {
  createStaff,
  listCustomers,
  listStaff,
  updateStaff,
} from "../../services/staffService";
import StaffManagementPage from "./StaffManagementPage";

jest.mock("sweetalert2", () => ({
  __esModule: true,
  default: {
    fire: jest.fn().mockResolvedValue({ isConfirmed: true }),
  },
}));
jest.mock("../../hooks/useAuth", () => ({
  useAuth: () => ({
    user: { id: "1", role: "ADMIN", fullName: "System Admin" },
  }),
}));

jest.mock("../../services/staffService", () => ({
  listStaff: jest.fn(),
  listCustomers: jest.fn(),
  createStaff: jest.fn(),
  updateStaff: jest.fn(),
}));

const roster = {
  staff: [
    {
      id: "1",
      fullName: "System Admin",
      email: "admin@grandstay.example",
      mobile: "01711000001",
      role: "ADMIN" as const,
      isActive: true,
      mustResetPw: false,
      createdAt: "2026-11-25T00:00:00.000Z",
    },
    {
      id: "2",
      fullName: "Rubina Akter",
      email: "reception1@grandstay.example",
      mobile: "01722000001",
      role: "RECEPTIONIST" as const,
      isActive: true,
      mustResetPw: false,
      createdAt: "2026-11-25T00:00:00.000Z",
    },
  ],
  summary: { total: 2, admins: 1, receptionists: 1, active: 2 },
};

const customers = {
  customers: [
    {
      id: "3",
      fullName: "Rahim Uddin",
      email: "rahim@example.com",
      mobile: "01733000003",
      role: "CUSTOMER" as const,
      isActive: true,
      mustResetPw: false,
      createdAt: "2026-11-25T00:00:00.000Z",
    },
  ],
  summary: { total: 1, active: 1 },
};

function CurrentSearch() {
  const location = useLocation();

  return <output data-testid="location-search">{location.search}</output>;
}

function renderPage(initialEntry = "/admin/staff") {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <QueryClientProvider client={client}>
        <StaffManagementPage />
        <CurrentSearch />
      </QueryClientProvider>
    </MemoryRouter>,
  );
}

describe("StaffManagementPage", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(listStaff).mockResolvedValue(roster);
    jest.mocked(listCustomers).mockResolvedValue(customers);
    jest.mocked(createStaff).mockResolvedValue(roster.staff[1]);
    jest.mocked(updateStaff).mockResolvedValue({
      ...roster.staff[1],
      isActive: false,
    });
  });

  it("lists staff and lets an admin create, reassign, and deactivate accounts", async () => {
    const user = userEvent.setup();
    renderPage();

    expect(await screen.findByText("Rubina Akter")).toBeInTheDocument();
    expect(screen.getByText("2 shown")).toBeInTheDocument();
    expect(screen.getByText("Total Staff")).toBeInTheDocument();

    const deactivateButtons = screen.getAllByRole("button", {
      name: "Deactivate",
    });
    expect(deactivateButtons[0]).toBeDisabled();

    await user.click(deactivateButtons[1]);

    await waitFor(() => {
      expect(updateStaff).toHaveBeenCalledWith("2", { isActive: false });
    });

    await user.click(screen.getByRole("button", { name: "Add Receptionist" }));
    await user.type(screen.getByLabelText("Full name"), "Nabila Chowdhury");
    await user.type(
      screen.getByLabelText("Email"),
      "nabila.staff@grandstay.example",
    );
    await user.type(screen.getByLabelText("Mobile"), "01733000008");
    await user.type(
      screen.getByLabelText("Temporary password"),
      "Password@123",
    );
    await user.click(screen.getByRole("button", { name: "Create account" }));

    await waitFor(() => {
      expect(createStaff).toHaveBeenCalledWith({
        fullName: "Nabila Chowdhury",
        email: "nabila.staff@grandstay.example",
        mobile: "01733000008",
        password: "Password@123",
      });
    });
  });

  it("searches staff by the typed name", async () => {
    const user = userEvent.setup();
    renderPage();

    await screen.findByText("Rubina Akter");
    await user.type(screen.getByLabelText("Search Staff"), "rubina");

    await waitFor(() => {
      expect(listStaff).toHaveBeenCalledWith({ search: "rubina", role: "" });
    });
  });

  it("restores the customer directory from the URL on page load", async () => {
    renderPage("/admin/staff?view=customers");

    expect(await screen.findByText("Rahim Uddin")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Customers" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(
      screen.getByRole("heading", { name: "Customer Directory" }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Search Customers")).toBeInTheDocument();
    expect(listCustomers).toHaveBeenCalledWith({ search: "" });
  });

  it("updates the URL when switching between customer and staff directories", async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(screen.getByRole("button", { name: "Customers" }));
    expect(await screen.findByText("Rahim Uddin")).toBeInTheDocument();
    expect(screen.getByTestId("location-search")).toHaveTextContent(
      "?view=customers",
    );

    await user.click(screen.getByRole("button", { name: "Staff" }));
    expect(await screen.findByText("Rubina Akter")).toBeInTheDocument();
    expect(screen.getByTestId("location-search")).toBeEmptyDOMElement();
  });
});
