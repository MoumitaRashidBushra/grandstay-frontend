import axios from "axios";
import { useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, Eye, EyeOff } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import heroImage from "../assets/grandstay-sunset-resort.png";
import api from "../services/api";

const mobilePattern = /^1[3-9]\d{8}$/;

type RegistrationField = "email" | "mobile";

interface RegistrationError {
  field?: RegistrationField;
  message: string;
}

function getRegistrationErrorMessage(error: unknown): RegistrationError {
  if (!axios.isAxiosError<{ code?: unknown; message?: unknown }>(error)) {
    return { message: "Could not create the account. Please try again." };
  }

  const response = error.response;

  if (!response) {
    return {
      message:
        "Could not connect to the server. Check your connection and try again.",
    };
  }

  const code =
    typeof response.data?.code === "string"
      ? response.data.code.toUpperCase()
      : "";
  const message = response.data?.message;
  const serverMessage = Array.isArray(message)
    ? message
        .filter((item): item is string => typeof item === "string")
        .join(" ")
    : typeof message === "string"
      ? message
      : "";
  const normalizedMessage = serverMessage.toLowerCase();
  const isDuplicateMessage =
    /already exists|already registered|already in use|already taken|duplicate|is taken/.test(
      normalizedMessage,
    );

  if (
    ["EMAIL_TAKEN", "EMAIL_EXISTS", "EMAIL_ALREADY_EXISTS"].includes(code) ||
    (isDuplicateMessage && /e-?mail/.test(normalizedMessage))
  ) {
    return {
      field: "email",
      message:
        "An account with this email already exists. Please use another email or log in.",
    };
  }

  if (
    [
      "MOBILE_TAKEN",
      "MOBILE_EXISTS",
      "MOBILE_ALREADY_EXISTS",
      "PHONE_TAKEN",
      "PHONE_EXISTS",
      "PHONE_ALREADY_EXISTS",
    ].includes(code) ||
    (isDuplicateMessage && /mobile|phone|telephone/.test(normalizedMessage))
  ) {
    return {
      field: "mobile",
      message:
        "This mobile number is already registered. Please use another number.",
    };
  }

  if (response.status === 409) {
    return {
      message:
        "This email or mobile number is already registered. Please use different details or log in.",
    };
  }

  if (serverMessage) {
    const field = /e-?mail/.test(normalizedMessage)
      ? "email"
      : /mobile|phone|telephone/.test(normalizedMessage)
        ? "mobile"
        : undefined;

    return { field, message: serverMessage };
  }

  if (response.status >= 500) {
    return { message: "A server error occurred. Please try again later." };
  }

  return {
    message:
      "Could not create the account. Please check the details and try again.",
  };
}

function RegisterPage() {
  const navigate = useNavigate();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [mobile, setMobile] = useState("");
  const [password, setPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<RegistrationField, string>>
  >({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const mobileFormatError =
    mobile && !mobilePattern.test(mobile)
      ? "Enter a valid 10-digit Bangladesh mobile number."
      : undefined;
  const mobileError = fieldErrors.mobile ?? mobileFormatError;
  const passwordError =
    password.length === 0
      ? undefined
      : password.length < 8
        ? "Use at least 8 characters."
        : !/[A-Za-z]/.test(password)
          ? "Include at least one letter."
          : !/\d/.test(password)
            ? "Include at least one number."
            : undefined;

  const passwordChecks = [
    password.length >= 8,
    /[A-Za-z]/.test(password),
    /\d/.test(password),
  ];
  const passwordScore = passwordChecks.filter(Boolean).length;
  const passwordStrength = !password
    ? null
    : passwordScore < 3
      ? "Weak"
      : password.length >= 12 &&
          /[a-z]/.test(password) &&
          /[A-Z]/.test(password) &&
          /[^A-Za-z0-9\s]/.test(password)
        ? "Strong"
        : "Fair";
  const strengthLevel = !passwordStrength
    ? 0
    : passwordStrength === "Weak"
      ? 1
      : passwordStrength === "Fair"
        ? 2
        : 3;

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);
    setFieldErrors({});
    setIsSubmitting(true);

    try {
      await api.post("/auth/register", {
        fullName,
        email: email.trim(),
        mobile: `0${mobile}`,
        password,
      });
      toast.success("Account created. Please log in to continue.");
      navigate("/login", {
        replace: true,
        state: { email: email.trim() },
      });
    } catch (error) {
      const registrationError = getRegistrationErrorMessage(error);

      if (registrationError.field) {
        setFieldErrors({
          [registrationError.field]: registrationError.message,
        });
      } else {
        setErrorMessage(registrationError.message);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const clearFieldError = (field: RegistrationField) => {
    setFieldErrors((current) => ({ ...current, [field]: undefined }));
    setErrorMessage(null);
  };

  return (
    <main className="relative isolate flex min-h-screen items-center justify-center overflow-hidden bg-emerald-950 px-4 py-10 text-slate-900">
      <img
        alt=""
        aria-hidden="true"
        className="fixed inset-0 size-full object-cover object-center"
        src={heroImage}
      />
      <div aria-hidden="true" className="absolute inset-0 bg-emerald-950/40" />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-linear-to-br from-emerald-950/15 via-transparent to-black/25"
      />

      <section className="relative z-10 w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-lg sm:p-8">
        <header className="mb-8 text-center">
          <h1 className="font-serif text-3xl font-semibold text-emerald-950">
            Create your account
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Registration creates a customer account.
          </p>
        </header>

        <form className="space-y-5" onSubmit={submit}>
          <TextField
            id="register-name"
            label="Full name"
            value={fullName}
            onChange={setFullName}
            placeholder="e.g. Rahim Uddin"
            autoComplete="name"
            minLength={3}
            maxLength={120}
          />
          <TextField
            id="register-email"
            label="Email"
            type="email"
            value={email}
            onChange={(value) => {
              setEmail(value);
              clearFieldError("email");
            }}
            placeholder="you@example.com"
            autoComplete="email"
            error={fieldErrors.email}
          />
          <div>
            <label
              className="mb-2 block text-sm font-medium text-slate-700"
              htmlFor="register-mobile"
            >
              Mobile{" "}
              <span className="text-rose-600" aria-hidden="true">
                *
              </span>
            </label>

            <div className="flex gap-2">
              <div className="flex items-center rounded-lg border border-slate-300 bg-slate-100 px-4 text-base font-medium text-slate-700">
                +880
              </div>

              <input
                id="register-mobile"
                type="tel"
                value={mobile}
                onChange={(event) => {
                  setMobile(event.target.value.replace(/\D/g, "").slice(0, 10));
                  clearFieldError("mobile");
                }}
                placeholder="1711000001"
                autoComplete="off"
                inputMode="numeric"
                pattern="1[3-9][0-9]{8}"
                maxLength={10}
                minLength={10}
                aria-invalid={Boolean(mobileError)}
                aria-describedby={
                  mobileError ? "register-mobile-error" : undefined
                }
                className={`login-field min-w-0 flex-1 rounded-lg border px-4 py-3 text-base text-slate-900 outline-none transition placeholder:text-slate-400 ${
                  mobileError
                    ? "border-rose-300 bg-rose-50/40 focus:border-rose-600 focus:ring-2 focus:ring-rose-600/15"
                    : "border-slate-300 bg-slate-50 focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/15"
                }`}
                required
              />
            </div>

            {mobileError ? (
              <p
                id="register-mobile-error"
                className="mt-1 text-xs font-medium text-rose-700"
                role="alert"
              >
                {mobileError}
              </p>
            ) : null}

            <p className="mt-1 text-xs text-slate-500">
              Enter your 10-digit number after +880.
            </p>
          </div>
          <TextField
            id="register-password"
            label="Password"
            type="password"
            value={password}
            onChange={setPassword}
            placeholder="e.g. yourpassword1234"
            autoComplete="new-password"
            pattern="(?=.*[A-Za-z])(?=.*[0-9]).{8,64}"
            minLength={8}
            maxLength={64}
            error={passwordError}
          />
          <div
            className="-mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3"
            aria-live="polite"
          >
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs font-medium text-slate-700">
                Password strength
              </p>
              <span
                className={`text-xs font-semibold ${
                  passwordStrength === "Strong"
                    ? "text-emerald-700"
                    : passwordStrength === "Fair"
                      ? "text-amber-700"
                      : passwordStrength === "Weak"
                        ? "text-rose-600"
                        : "text-slate-500"
                }`}
              >
                {passwordStrength ?? "Not entered"}
              </span>
            </div>
            <div
              className="mt-2 grid grid-cols-3 gap-1"
              role="meter"
              aria-label={`Password strength: ${passwordStrength ?? "not entered"}`}
              aria-valuemin={0}
              aria-valuemax={3}
              aria-valuenow={strengthLevel}
            >
              {[0, 1, 2].map((segment) => (
                <span
                  key={segment}
                  className={`h-1.5 rounded-full ${
                    segment < strengthLevel
                      ? passwordStrength === "Strong"
                        ? "bg-emerald-600"
                        : passwordStrength === "Fair"
                          ? "bg-amber-500"
                          : "bg-rose-500"
                      : "bg-slate-200"
                  }`}
                />
              ))}
            </div>
          </div>

          {errorMessage ? (
            <p
              role="alert"
              className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
            >
              {errorMessage}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={isSubmitting}
            aria-busy={isSubmitting}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-800 px-4 py-3 font-semibold text-white transition hover:bg-emerald-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? "Creating..." : "Create account"}
            {!isSubmitting && <ArrowRight aria-hidden="true" size={18} />}
          </button>
        </form>

        <div className="mt-6 border-t border-slate-200 pt-5 text-center">
          <Link
            className="inline-flex items-center gap-2 text-sm text-slate-600 transition hover:text-emerald-800"
            to="/login"
          >
            <ArrowLeft aria-hidden="true" size={16} />
            Back to login
          </Link>
        </div>
      </section>
    </main>
  );
}

function TextField({
  id,
  label,
  value,
  onChange,
  type = "text",
  placeholder,
  autoComplete,
  inputMode,
  pattern,
  minLength,
  maxLength,
  error,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  placeholder?: string;
  autoComplete?: string;
  inputMode?: "tel" | "numeric";
  pattern?: string;
  minLength?: number;
  maxLength?: number;
  error?: string;
}) {
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  const isPassword = type === "password";

  return (
    <div>
      <label
        className="mb-2 block text-sm font-medium text-slate-700"
        htmlFor={id}
      >
        {label}{" "}
        <span className="text-rose-600" aria-hidden="true">
          *
        </span>
      </label>
      <div className="relative">
        <input
          id={id}
          type={isPassword && isPasswordVisible ? "text" : type}
          value={value}
          placeholder={placeholder}
          autoComplete={autoComplete}
          inputMode={inputMode}
          pattern={pattern}
          maxLength={maxLength}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          onChange={(event) => onChange(event.target.value)}
          className={`login-field w-full rounded-lg border px-4 py-3 text-base text-slate-900 outline-none transition placeholder:text-slate-400 ${
            error
              ? "border-rose-300 bg-rose-50/40 focus:border-rose-600 focus:ring-2 focus:ring-rose-600/15"
              : "border-slate-300 bg-slate-50 focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/15"
          } ${isPassword ? "pr-14" : "pr-4"}`}
          required
          minLength={minLength ?? (isPassword ? 8 : undefined)}
        />
        {error ? (
          <p
            id={`${id}-error`}
            className="mt-1 text-xs font-medium text-rose-700"
            role="alert"
          >
            {error}
          </p>
        ) : null}
        {isPassword ? (
          <button
            type="button"
            onClick={() => setIsPasswordVisible((visible) => !visible)}
            aria-label={isPasswordVisible ? "Hide password" : "Show password"}
            aria-pressed={isPasswordVisible}
            className="absolute right-1 top-1/2 flex size-11 -translate-y-1/2 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
          >
            {isPasswordVisible ? (
              <EyeOff aria-hidden="true" size={18} />
            ) : (
              <Eye aria-hidden="true" size={18} />
            )}
          </button>
        ) : null}
      </div>
    </div>
  );
}

export default RegisterPage;
