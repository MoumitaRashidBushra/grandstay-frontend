import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import api from "../services/api";
import RegisterPage from "./RegisterPage";

jest.mock("../services/api", () => ({
  __esModule: true,
  default: { post: jest.fn() },
}));

function LoginLanding() {
  const location = useLocation();
  const state = location.state as { email?: string } | null;

  return <p>Login email: {state?.email}</p>;
}

function fillRegistrationForm() {
  fireEvent.change(screen.getByLabelText(/Full name/), {
    target: { value: "Sample Customer" },
  });
  fireEvent.change(screen.getByLabelText(/Email/), {
    target: { value: "customer@example.com" },
  });
  fireEvent.change(screen.getByLabelText(/Mobile/), {
    target: { value: "01711000001" },
  });
  fireEvent.change(screen.getByLabelText(/Password/, { selector: "input" }), {
    target: { value: "Sample-password1" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Create account" }));
}

describe("RegisterPage", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("creates the account and continues to login with the email prefilled", async () => {
    jest.mocked(api.post).mockResolvedValue({ data: {} });

    render(
      <MemoryRouter initialEntries={["/register"]}>
        <Routes>
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/login" element={<LoginLanding />} />
        </Routes>
      </MemoryRouter>,
    );

    fillRegistrationForm();

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith("/auth/register", {
        fullName: "Sample Customer",
        email: "customer@example.com",
        mobile: "01711000001",
        password: "Sample-password1",
      });
    });
    expect(
      await screen.findByText("Login email: customer@example.com"),
    ).toBeInTheDocument();
  });

  it.each([
    [
      "EMAIL_TAKEN",
      "An account with this email already exists. Please use another email or log in.",
    ],
    [
      "MOBILE_TAKEN",
      "This mobile number is already registered. Please use another number.",
    ],
  ])(
    "shows a clear message when registration returns %s",
    async (code, message) => {
      jest.mocked(api.post).mockRejectedValue({
        isAxiosError: true,
        response: { status: 409, data: { code } },
      });

      render(
        <MemoryRouter>
          <RegisterPage />
        </MemoryRouter>,
      );

      fillRegistrationForm();

      const fieldLabel = code === "EMAIL_TAKEN" ? /Email/ : /Mobile/;
      const field = screen.getByLabelText(fieldLabel);

      expect(await screen.findByRole("alert")).toHaveTextContent(message);
      expect(field).toHaveAttribute("aria-invalid", "true");

      fireEvent.change(field, {
        target: {
          value:
            code === "EMAIL_TAKEN" ? "new-customer@example.com" : "01711000002",
        },
      });

      expect(screen.queryByText(message)).not.toBeInTheDocument();
      expect(field).toHaveAttribute("aria-invalid", "false");
    },
  );

  it("uses a field-specific server message when no known error code is returned", async () => {
    jest.mocked(api.post).mockRejectedValue({
      isAxiosError: true,
      response: {
        status: 409,
        data: { message: "This phone number is already registered" },
      },
    });

    render(
      <MemoryRouter>
        <RegisterPage />
      </MemoryRouter>,
    );

    fillRegistrationForm();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "This mobile number is already registered. Please use another number.",
    );
  });

  it("marks every field required and allows the password to be shown", () => {
    render(
      <MemoryRouter>
        <RegisterPage />
      </MemoryRouter>,
    );

    const password = screen.getByLabelText(/Password/, { selector: "input" });
    expect(screen.getByLabelText(/Full name/)).toBeRequired();
    expect(screen.getByLabelText(/Email/)).toBeRequired();
    expect(screen.getByLabelText(/Mobile/)).toBeRequired();
    expect(password).toBeRequired();
    expect(password).toHaveAttribute("type", "password");

    fireEvent.click(screen.getByRole("button", { name: "Show password" }));

    expect(password).toHaveAttribute("type", "text");
    expect(
      screen.getByRole("button", { name: "Hide password" }),
    ).toHaveAttribute("aria-pressed", "true");
  });

  it("keeps the background fixed and mobile inputs at 16px", () => {
    render(
      <MemoryRouter>
        <RegisterPage />
      </MemoryRouter>,
    );

    expect(document.querySelector("main > img")).toHaveClass("fixed");
    for (const label of [/Full name/, /Email/, /Mobile/]) {
      expect(screen.getByLabelText(label)).toHaveClass("text-base");
    }
    expect(
      screen.getByLabelText(/Password/, { selector: "input" }),
    ).toHaveClass("text-base");
  });

  it("validates Bangladesh mobile format and reports password strength", () => {
    render(
      <MemoryRouter>
        <RegisterPage />
      </MemoryRouter>,
    );

    fireEvent.change(screen.getByLabelText(/Mobile/), {
      target: { value: "12345" },
    });
    expect(screen.getByLabelText(/Mobile/)).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    expect(
      screen.getByText(/11-digit Bangladesh mobile number/),
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Password/, { selector: "input" }), {
      target: { value: "short" },
    });
    expect(screen.getByText("Weak")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Password/, { selector: "input" }), {
      target: { value: "onlyletters" },
    });
    expect(
      screen.getByText("Include at least one number."),
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Password/, { selector: "input" }), {
      target: { value: "StrongPass123!" },
    });
    expect(screen.getByText("Strong")).toBeInTheDocument();
    expect(
      screen.getByLabelText(/Password/, { selector: "input" }),
    ).toHaveAttribute("maxlength", "64");
  });
});
