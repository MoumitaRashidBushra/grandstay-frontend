import {
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
} from "lucide-react";
import type {
  ChangeEventHandler,
  FocusEventHandler,
  FormEventHandler,
} from "react";
import { useState } from "react";
import type { FieldErrors, UseFormRegister } from "react-hook-form";
import { Link } from "react-router-dom";
import heroImage from "../assets/grandstay-sunset-resort.png";
import type { LoginCredentials } from "../types/auth";

interface LoginUIProps {
  errorMessage: string | null;
  errors: FieldErrors<LoginCredentials>;
  isPending: boolean;
  isLocked: boolean;
  isCheckingLockStatus: boolean;
  remainingTime: string | null;
  onEmailBlur: FocusEventHandler<HTMLInputElement>;
  onEmailChange: ChangeEventHandler<HTMLInputElement>;
  onSubmit: FormEventHandler<HTMLFormElement>;
  register: UseFormRegister<LoginCredentials>;
}

function LoginUI({
  errorMessage,
  errors,
  isPending,
  isLocked,
  isCheckingLockStatus,
  remainingTime,
  onEmailBlur,
  onEmailChange,
  onSubmit,
  register,
}: LoginUIProps) {
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);

  return (
    <main className="relative isolate flex min-h-screen items-center justify-center overflow-hidden bg-emerald-950 px-4 py-10 text-slate-900">
      <img
        alt=""
        aria-hidden="true"
        className="absolute inset-0 size-full object-cover object-center"
        src={heroImage}
      />

      <div aria-hidden="true" className="absolute inset-0 bg-emerald-950/40" />

      <div
        aria-hidden="true"
        className="absolute inset-0 bg-linear-to-br from-emerald-950/15 via-transparent to-black/25"
      />

      <section className="relative z-10 w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-lg sm:p-8">
        <header className="mb-8 text-center">
          <h1 className="font-serif text-3xl font-semibold">Welcome back</h1>
          <p className="mt-2 text-sm text-slate-600">Login to your account</p>
        </header>

        <form onSubmit={onSubmit} className="space-y-5" noValidate>
          <div>
            <label
              className="mb-2 block text-sm font-medium text-slate-700"
              htmlFor="email"
            >
              Email
            </label>

            <div className="relative">
              <Mail
                aria-hidden="true"
                className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
                size={18}
              />

              <input
                id="email"
                type="email"
                autoComplete="email"
                aria-invalid={Boolean(errors.email)}
                aria-describedby={errors.email ? "email-error" : undefined}
                {...register("email", {
                  onBlur: onEmailBlur,
                  onChange: onEmailChange,
                })}
                placeholder="Enter your email"
                className="login-field w-full rounded-lg border border-slate-300 bg-slate-50 py-3 pl-11 pr-4 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/15"
              />
            </div>

            {errors.email && (
              <p className="mt-2 text-sm text-rose-600" id="email-error">
                {errors.email.message}
              </p>
            )}

            <div className="mt-2 min-h-4">
              {isCheckingLockStatus && (
                <p className="text-xs leading-4 text-slate-500" role="status">
                  Checking account status...
                </p>
              )}
            </div>
          </div>

          <div>
            <label
              className="mb-2 block text-sm font-medium text-slate-700"
              htmlFor="password"
            >
              Password
            </label>

            <div className="relative">
              <LockKeyhole
                aria-hidden="true"
                className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
                size={18}
              />

              <input
                id="password"
                type={isPasswordVisible ? "text" : "password"}
                autoComplete="current-password"
                aria-invalid={Boolean(errors.password)}
                aria-describedby={
                  errors.password ? "password-error" : undefined
                }
                {...register("password")}
                placeholder="Enter your password"
                className="login-field w-full rounded-lg border border-slate-300 bg-slate-50 py-3 pl-11 pr-12 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/15"
              />
              <button
                type="button"
                onClick={() => setIsPasswordVisible((visible) => !visible)}
                aria-label={
                  isPasswordVisible ? "Hide password" : "Show password"
                }
                aria-pressed={isPasswordVisible}
                className="absolute inset-y-0 right-3 flex items-center text-slate-500 hover:text-emerald-800 focus-visible:outline-2 focus-visible:outline-emerald-700"
              >
                {isPasswordVisible ? (
                  <EyeOff aria-hidden="true" size={18} />
                ) : (
                  <Eye aria-hidden="true" size={18} />
                )}
              </button>
            </div>

            {errors.password && (
              <p className="mt-2 text-sm text-rose-600" id="password-error">
                {errors.password.message}
              </p>
            )}
          </div>

          {isLocked && remainingTime && (
            <div
              className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900"
              role="status"
              aria-live="polite"
            >
              <p className="font-semibold">Account temporarily locked</p>

              <p className="mt-1">
                Too many unsuccessful login attempts. Please try again in:
              </p>

              <p className="mt-2 text-center text-2xl font-bold tabular-nums">
                {remainingTime}
              </p>
            </div>
          )}

          {errorMessage && (
            <p
              role="alert"
              className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
            >
              {errorMessage}
            </p>
          )}

          <button
            type="submit"
            disabled={isPending || isLocked}
            aria-busy={isPending}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-800 px-4 py-3 font-semibold text-white transition hover:bg-emerald-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isPending
              ? "Logging in..."
              : isLocked
                ? "Temporarily locked"
                : "Login"}

            {!isPending && !isLocked && (
              <ArrowRight aria-hidden="true" size={18} />
            )}
          </button>
        </form>

        <div className="mt-6 border-t border-slate-200 pt-5 text-center">
          <Link
            className="mb-3 block text-sm font-medium text-emerald-800 hover:text-emerald-950"
            to="/register"
          >
            Create a customer account
          </Link>

          <Link
            className="inline-flex items-center gap-2 text-sm text-slate-600 transition hover:text-emerald-800"
            to="/"
          >
            <ArrowLeft aria-hidden="true" size={16} />
            Back to home
          </Link>
        </div>
      </section>
    </main>
  );
}

export default LoginUI;
