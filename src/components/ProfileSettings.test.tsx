import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { toast } from "sonner";
import { MemoryRouter } from "react-router-dom";
import { AuthContext } from "../context/AuthContextValue";
import type { AuthContextType } from "../context/AuthContextValue";
import api from "../services/api";
import ProfileSettings from "./ProfileSettings";

jest.mock("../services/api", () => ({
  __esModule: true,
  default: { patch: jest.fn() },
}));

jest.mock("sonner", () => ({
  toast: {
    success: jest.fn(),
    error: jest.fn(),
  },
}));

function renderProfile() {
  const updateUserProfile = jest.fn();
  const authValue: AuthContextType = {
    user: {
      id: "customer-1",
      fullName: "Sample Customer",
      email: "customer@example.com",
      mobile: "01711000001",
      role: "CUSTOMER",
      mustResetPw: false,
    },
    accessToken: "test-token",
    isAuthenticated: true,
    isInitializing: false,
    loginUser: jest.fn(),
    updateUserProfile,
    updateAccessToken: jest.fn(),
    logout: jest.fn(),
    finishInitialization: jest.fn(),
    markPasswordChanged: jest.fn(),
  };

  render(
    <AuthContext.Provider value={authValue}>
      <MemoryRouter>
        <ProfileSettings area="customer" passwordPath="/change-password" />
      </MemoryRouter>
    </AuthContext.Provider>,
  );

  return { updateUserProfile };
}

describe("ProfileSettings", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("saves editable details and notifies the user", async () => {
    jest.mocked(api.patch).mockResolvedValue({ data: {} });
    const { updateUserProfile } = renderProfile();

    fireEvent.click(screen.getByRole("button", { name: "Edit profile" }));
    fireEvent.change(screen.getByLabelText(/Full name/), {
      target: { value: "Updated Customer" },
    });
    fireEvent.change(screen.getByLabelText(/Mobile/), {
      target: { value: "01711000002" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() => {
      expect(api.patch).toHaveBeenCalledWith("/me", {
        fullName: "Updated Customer",
        mobile: "01711000002",
      });
    });
    expect(updateUserProfile).toHaveBeenCalledWith({
      fullName: "Updated Customer",
      mobile: "01711000002",
    });
    expect(toast.success).toHaveBeenCalledWith("Profile updated successfully.");
    expect(
      screen.getByText("Email cannot be changed here."),
    ).toBeInTheDocument();
  });

  it("shows a clear mobile error and clears it when the number changes", async () => {
    jest.mocked(api.patch).mockRejectedValue({
      isAxiosError: true,
      response: { status: 409, data: { code: "MOBILE_TAKEN" } },
    });
    renderProfile();

    fireEvent.click(screen.getByRole("button", { name: "Edit profile" }));
    fireEvent.change(screen.getByLabelText(/Mobile/), {
      target: { value: "01711000002" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    expect(
      await screen.findByText("This mobile number is already in use."),
    ).toBeInTheDocument();
    expect(toast.error).toHaveBeenCalledWith(
      "This mobile number is already in use.",
    );

    const mobileField = screen.getByLabelText(/Mobile/);
    expect(mobileField).toHaveAttribute("aria-invalid", "true");
    fireEvent.change(mobileField, { target: { value: "01711000003" } });
    expect(
      screen.queryByText("This mobile number is already in use."),
    ).not.toBeInTheDocument();
  });

  it("shows the backend name validation message beside the full name field", async () => {
    jest.mocked(api.patch).mockRejectedValue({
      isAxiosError: true,
      response: {
        status: 400,
        data: { message: "fullName must be at least 3 characters" },
      },
    });
    renderProfile();

    fireEvent.click(screen.getByRole("button", { name: "Edit profile" }));
    fireEvent.change(screen.getByLabelText(/Full name/), {
      target: { value: "nn" },
    });
    fireEvent.change(screen.getByLabelText(/Mobile/), {
      target: { value: "01711000002" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    expect(
      await screen.findByText("Full name must be at least 3 characters"),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/Full name/)).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    expect(toast.error).toHaveBeenCalledWith(
      "Full name must be at least 3 characters",
    );
  });
});
