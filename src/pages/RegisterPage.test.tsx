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
    target: { value: "1711000001" },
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

  it("marks fields as required and applies the correct input lengths", () => {
    render(
      <MemoryRouter>
        <RegisterPage />
      </MemoryRouter>,
    );

    const fullName = screen.getByLabelText(/Full name/);
    const mobile = screen.getByLabelText(/Mobile/);

    expect(fullName).toBeRequired();
    expect(fullName).toHaveAttribute("minlength", "3");
    expect(fullName).toHaveAttribute("maxlength", "120");

    expect(mobile).toBeRequired();
    expect(mobile).toHaveAttribute("minlength", "10");
    expect(mobile).toHaveAttribute("maxlength", "10");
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
            code === "EMAIL_TAKEN" ? "new-customer@example.com" : "1711000002",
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

    const mobile = screen.getByLabelText(/Mobile/);

    // Fixed country code is displayed.
    expect(screen.getByText("+880")).toBeInTheDocument();

    // Reject numbers beginning with 11 or 12.
    for (const invalidNumber of ["1110000001", "1210000001"]) {
      fireEvent.change(mobile, {
        target: { value: invalidNumber },
      });

      expect(mobile).toHaveAttribute("aria-invalid", "true");
      expect(
        screen.getByText(/10-digit Bangladesh mobile number/),
      ).toBeInTheDocument();
    }

    // Accept a valid 10-digit local number.
    fireEvent.change(mobile, {
      target: { value: "1711000001" },
    });

    expect(mobile).toHaveAttribute("aria-invalid", "false");
    expect(
      screen.queryByText(/10-digit Bangladesh mobile number/),
    ).not.toBeInTheDocument();

    // Password validation.
    const password = screen.getByLabelText(/Password/, {
      selector: "input",
    });

    fireEvent.change(password, {
      target: { value: "short" },
    });
    expect(screen.getByText("Weak")).toBeInTheDocument();

    fireEvent.change(password, {
      target: { value: "onlyletters" },
    });
    expect(
      screen.getByText("Include at least one number."),
    ).toBeInTheDocument();

    fireEvent.change(password, {
      target: { value: "StrongPass123!" },
    });
    expect(screen.getByText("Strong")).toBeInTheDocument();
    expect(password).toHaveAttribute("maxlength", "64");
  });
});
