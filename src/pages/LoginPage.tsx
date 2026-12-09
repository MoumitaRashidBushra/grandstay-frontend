import { zodResolver } from "@hookform/resolvers/zod";
import axios, { AxiosHeaders } from "axios";
import type { FormEventHandler } from "react";
import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { z } from "zod";
import LoginUI from "../components/LoginUI";
import { useAuth } from "../hooks/useAuth";
import { useLogin } from "../hooks/useLogin";
import { getCurrentUser, getLockStatus } from "../services/authService";
import type { LoginCredentials } from "../types/auth";

const loginSchema = z.object({
  email: z.string().email("Enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});

interface LoginRedirectState {
  email?: string;
  from?: {
    pathname?: string;
    search?: string;
    hash?: string;
  };
}

function getApiErrorCode(error: unknown): string | null {
  if (!axios.isAxiosError(error)) {
    return null;
  }

  const responseData: unknown = error.response?.data;

  if (
    typeof responseData !== "object" ||
    responseData === null ||
    !("code" in responseData)
  ) {
    return null;
  }

  return typeof responseData.code === "string" ? responseData.code : null;
}

function getRetryAfterSeconds(error: unknown): number {
  if (!axios.isAxiosError(error)) {
    return 0;
  }

  const responseData: unknown = error.response?.data;

  if (
    typeof responseData === "object" &&
    responseData !== null &&
    "retryAfterSeconds" in responseData &&
    typeof responseData.retryAfterSeconds === "number"
  ) {
    return Math.max(0, Math.ceil(responseData.retryAfterSeconds));
  }

  const headers = error.response?.headers;

  const headerValue =
    headers instanceof AxiosHeaders
      ? headers.get("Retry-After")
      : (headers?.["retry-after"] ?? headers?.["Retry-After"]);

  const parsedHeader = Number(headerValue);

  return Number.isFinite(parsedHeader) && parsedHeader > 0
    ? Math.ceil(parsedHeader)
    : 0;
}

function formatCountdown(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;

  return `${String(minutes).padStart(2, "0")}:${String(remainingSeconds).padStart(2, "0")}`;
}

function LoginPage() {
  const loginMutation = useLogin();
  const navigate = useNavigate();
  const location = useLocation();

  const redirectState = location.state as LoginRedirectState | null;
  const returnLocation = redirectState?.from;

  const { loginUser } = useAuth();

  const [remainingSeconds, setRemainingSeconds] = useState<number | null>(null);
  const [isCheckingLockStatus, setIsCheckingLockStatus] = useState(false);

  const emailRef = useRef("");
  const lockStatusRequestId = useRef(0);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<LoginCredentials>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: redirectState?.email ?? "" },
  });

  // Check the lock status using the backend as the source of truth.
  const checkAccountLockStatus = async (email: string) => {
    const normalizedEmail = email.trim();
    const requestId = ++lockStatusRequestId.current;

    if (!z.string().email().safeParse(normalizedEmail).success) {
      setRemainingSeconds(null);
      setIsCheckingLockStatus(false);
      return;
    }

    emailRef.current = normalizedEmail;
    setIsCheckingLockStatus(true);

    try {
      const status = await getLockStatus(normalizedEmail);

      if (
        lockStatusRequestId.current !== requestId ||
        emailRef.current !== normalizedEmail
      ) {
        return;
      }

      setRemainingSeconds(
        status.isLocked && status.retryAfterSeconds > 0
          ? Math.ceil(status.retryAfterSeconds)
          : null,
      );
    } catch {
      // Keep login available if the lock-status request cannot be completed.
    } finally {
      if (lockStatusRequestId.current === requestId) {
        setIsCheckingLockStatus(false);
      }
    }
  };

  // Check the account when the user leaves the email field.
  const handleEmailBlur = (event: React.FocusEvent<HTMLInputElement>) => {
    void checkAccountLockStatus(event.currentTarget.value);
  };

  // Clear the previous email's lock status when the email changes.
  const handleEmailChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    lockStatusRequestId.current += 1;
    emailRef.current = event.currentTarget.value.trim();

    setRemainingSeconds(null);
    setIsCheckingLockStatus(false);
  };

  // Update the countdown once per second.
  useEffect(() => {
    if (remainingSeconds === null || remainingSeconds <= 0) {
      return;
    }

    const timer = window.setInterval(() => {
      setRemainingSeconds((current) => {
        if (current === null || current <= 1) {
          return null;
        }

        return current - 1;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [remainingSeconds]);

  const isLocked = remainingSeconds !== null && remainingSeconds > 0;

  const errorMessage = loginMutation.isError
    ? axios.isAxiosError(loginMutation.error)
      ? !loginMutation.error.response
        ? "We're unable to connect right now. Please check your internet connection and try again."
        : loginMutation.error.response.status === 403 &&
            getApiErrorCode(loginMutation.error) === "ACCOUNT_INACTIVE"
          ? "Your account is deactivated. Please contact the hotel."
          : loginMutation.error.response.status === 401
            ? "Invalid email or password"
            : loginMutation.error.response.status === 429 &&
                getApiErrorCode(loginMutation.error) === "TEMPORARILY_LOCKED"
              ? `Your account is temporarily locked. Try again in ${formatCountdown(
                  remainingSeconds ?? getRetryAfterSeconds(loginMutation.error),
                )}.`
              : loginMutation.error.response.status === 429
                ? "Too many requests. Please wait before trying again."
                : loginMutation.error.response.status >= 500
                  ? "Server error. Please try again later."
                  : "Unable to log in. Please try again."
      : "Something went wrong. Please try again."
    : null;

  const onSubmit = async (data: LoginCredentials) => {
    if (isLocked) {
      return;
    }

    try {
      const response = await loginMutation.mutateAsync(data);

      let authenticatedUser = response.user;

      try {
        authenticatedUser = await getCurrentUser(response.accessToken);
      } catch {
        toast.error("Could not load your profile details. Please refresh.");
      }

      loginUser({ ...response, user: authenticatedUser });

      toast.success("Login successful!", {
        description: "Welcome back to GrandStay.",
      });

      reset();

      if (response.user.mustResetPw) {
        navigate("/staff/change-password", { replace: true });
        return;
      }

      switch (response.user.role) {
        case "ADMIN":
          navigate("/admin", { replace: true });
          break;

        case "RECEPTIONIST":
          navigate("/staff", { replace: true });
          break;

        case "CUSTOMER":
          if (
            returnLocation?.pathname === "/rooms" ||
            returnLocation?.pathname === "/customer" ||
            returnLocation?.pathname?.startsWith("/customer/")
          ) {
            navigate(
              `${returnLocation.pathname}${returnLocation.search ?? ""}${returnLocation.hash ?? ""}`,
              { replace: true },
            );
          } else {
            navigate("/customer", { replace: true });
          }
          break;
      }
    } catch (error) {
      // Start the countdown immediately when the backend reports a locked account.
      if (
        axios.isAxiosError(error) &&
        getApiErrorCode(error) === "TEMPORARILY_LOCKED"
      ) {
        lockStatusRequestId.current += 1;
        setIsCheckingLockStatus(false);

        const retryAfter = getRetryAfterSeconds(error);

        if (retryAfter > 0) {
          setRemainingSeconds(retryAfter);
        }
      }
    }
  };

  // Invoke React Hook Form's handler only when the form is submitted.
  const handleFormSubmit: FormEventHandler<HTMLFormElement> = (event) => {
    void handleSubmit(onSubmit)(event);
  };

  return (
    <LoginUI
      errorMessage={errorMessage}
      errors={errors}
      isPending={loginMutation.isPending}
      isLocked={isLocked}
      isCheckingLockStatus={isCheckingLockStatus}
      remainingTime={
        isLocked && remainingSeconds !== null
          ? formatCountdown(remainingSeconds)
          : null
      }
      onEmailBlur={handleEmailBlur}
      onEmailChange={handleEmailChange}
      onSubmit={handleFormSubmit}
      register={register}
    />
  );
}

export default LoginPage;
