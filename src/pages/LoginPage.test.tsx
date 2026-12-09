import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { AxiosError, AxiosHeaders } from "axios";
import { MemoryRouter } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import { useLogin } from "../hooks/useLogin";
import { getCurrentUser, getLockStatus } from "../services/authService";
import LoginPage from "./LoginPage";

jest.mock("../hooks/useLogin", () => ({
  useLogin: jest.fn(),
}));

jest.mock("../hooks/useAuth", () => ({
  useAuth: jest.fn(),
}));

jest.mock("../services/authService", () => ({
  getCurrentUser: jest.fn(),
  getLockStatus: jest.fn(),
}));

describe("LoginPage", () => {
  beforeEach(() => {
    jest.clearAllMocks();

    jest.mocked(useLogin).mockReturnValue({
      isError: false,
      isPending: false,
      error: null,
      mutateAsync: jest.fn(),
    } as never);

    jest.mocked(useAuth).mockReturnValue({ loginUser: jest.fn() } as never);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it("shows the inactive-account message for ACCOUNT_INACTIVE", () => {
    jest.mocked(useLogin).mockReturnValue({
      isError: true,
      isPending: false,
      error: new AxiosError(
        "Forbidden",
        "ERR_BAD_REQUEST",
        undefined,
        undefined,
        {
          config: { headers: new AxiosHeaders() },
          data: {
            code: "ACCOUNT_INACTIVE",
            message: "Forbidden",
            statusCode: 403,
          },
          headers: new AxiosHeaders(),
          status: 403,
          statusText: "Forbidden",
        },
      ),
      mutateAsync: jest.fn(),
    } as never);

    render(
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>,
    );

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Your account is deactivated. Please contact the hotel.",
    );
  });

  it("does not label an unrelated 403 as an inactive account", () => {
    jest.mocked(useLogin).mockReturnValue({
      isError: true,
      isPending: false,
      error: new AxiosError(
        "Forbidden",
        "ERR_BAD_REQUEST",
        undefined,
        undefined,
        {
          config: { headers: new AxiosHeaders() },
          data: {
            message: "Forbidden",
            error: "Forbidden",
            statusCode: 403,
          },
          headers: new AxiosHeaders(),
          status: 403,
          statusText: "Forbidden",
        },
      ),
      mutateAsync: jest.fn(),
    } as never);

    render(
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>,
    );

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Unable to log in. Please try again.",
    );

    expect(screen.getByRole("alert")).not.toHaveTextContent(
      "Your account is deactivated.",
    );
  });

  it("shows the lock countdown and disables login for a locked account", async () => {
    jest.mocked(getLockStatus).mockResolvedValue({
      isLocked: true,
      retryAfterSeconds: 900,
    });

    render(
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>,
    );

    const emailInput = screen.getByLabelText("Email");

    fireEvent.change(emailInput, {
      target: { value: "customer@example.com" },
    });

    fireEvent.blur(emailInput);

    expect(
      await screen.findByText("Account temporarily locked"),
    ).toBeInTheDocument();

    expect(screen.getByText("15:00")).toBeInTheDocument();

    expect(
      screen.getByRole("button", { name: "Temporarily locked" }),
    ).toBeDisabled();

    expect(getLockStatus).toHaveBeenCalledWith("customer@example.com");
  });

  it("keeps login enabled when the backend reports an unlocked account", async () => {
    jest.mocked(getLockStatus).mockResolvedValue({
      isLocked: false,
      retryAfterSeconds: 0,
    });

    render(
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>,
    );

    const emailInput = screen.getByLabelText("Email");

    fireEvent.change(emailInput, {
      target: { value: "customer@example.com" },
    });

    fireEvent.blur(emailInput);

    await waitFor(() => {
      expect(getLockStatus).toHaveBeenCalledWith("customer@example.com");
    });

    expect(screen.getByRole("button", { name: "Login" })).toBeEnabled();

    expect(
      screen.queryByText("Account temporarily locked"),
    ).not.toBeInTheDocument();
  });

  it("loads the current profile after login to include fields missing from the login response", async () => {
    const loginResponse = {
      accessToken: "access-token",
      user: {
        id: "customer-1",
        fullName: "Sample Customer",
        email: "customer@example.com",
        role: "CUSTOMER" as const,
        mustResetPw: false,
      },
    };

    const currentUser = {
      ...loginResponse.user,
      mobile: "01711000001",
    };

    const loginUser = jest.fn();
    const mutateAsync = jest.fn().mockResolvedValue(loginResponse);

    jest.mocked(useAuth).mockReturnValue({ loginUser } as never);

    jest.mocked(useLogin).mockReturnValue({
      isError: false,
      isPending: false,
      error: null,
      mutateAsync,
    } as never);

    jest.mocked(getCurrentUser).mockResolvedValue(currentUser);

    render(
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>,
    );

    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "customer@example.com" },
    });

    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "password" },
    });

    fireEvent.click(screen.getByRole("button", { name: "Login" }));

    await waitFor(() => {
      expect(getCurrentUser).toHaveBeenCalledWith("access-token");

      expect(loginUser).toHaveBeenCalledWith({
        ...loginResponse,
        user: currentUser,
      });
    });
  });

  it("decreases the lock countdown by one second", async () => {
    jest.useFakeTimers();

    jest.mocked(getLockStatus).mockResolvedValue({
      isLocked: true,
      retryAfterSeconds: 900,
    });

    render(
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>,
    );

    const emailInput = screen.getByLabelText("Email");

    fireEvent.change(emailInput, {
      target: { value: "customer@example.com" },
    });

    fireEvent.blur(emailInput);

    await act(async () => {
      await Promise.resolve();
    });

    expect(screen.getByText("15:00")).toBeInTheDocument();

    act(() => {
      jest.advanceTimersByTime(1000);
    });

    expect(screen.getByText("14:59")).toBeInTheDocument();
  });

  it("starts the lock countdown when login returns TEMPORARILY_LOCKED", async () => {
    const lockedError = new AxiosError(
      "Too Many Requests",
      "ERR_BAD_REQUEST",
      undefined,
      undefined,
      {
        config: { headers: new AxiosHeaders() },
        data: {
          code: "TEMPORARILY_LOCKED",
          statusCode: 429,
          message: "Account temporarily locked.",
        },
        headers: new AxiosHeaders({
          "Retry-After": "120",
        }),
        status: 429,
        statusText: "Too Many Requests",
      },
    );

    const mutateAsync = jest.fn().mockRejectedValue(lockedError);

    jest.mocked(useLogin).mockReturnValue({
      isError: false,
      isPending: false,
      error: null,
      mutateAsync,
    } as never);

    render(
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>,
    );

    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "customer@example.com" },
    });

    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "wrong-password" },
    });

    fireEvent.click(screen.getByRole("button", { name: "Login" }));

    // First verify that the form submission invokes the login mutation.
    await waitFor(() => {
      expect(mutateAsync).toHaveBeenCalledTimes(1);
    });

    // Then verify that TEMPORARILY_LOCKED starts the countdown.
    expect(
      await screen.findByText("Account temporarily locked"),
    ).toBeInTheDocument();

    expect(screen.getByText("02:00")).toBeInTheDocument();

    expect(
      screen.getByRole("button", { name: "Temporarily locked" }),
    ).toBeDisabled();
  });
});
