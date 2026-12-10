import axios from "axios";
import {
  Check,
  KeyRound,
  Mail,
  Pencil,
  ShieldCheck,
  UserRound,
  X,
} from "lucide-react";
import { useState, type FormEvent, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { useAuth } from "../hooks/useAuth";
import api from "../services/api";

const mobilePattern = /^01[3-9]\d{8}$/;

type ProfileField = "fullName" | "mobile";

interface ProfileUpdateError {
  field?: ProfileField;
  message: string;
}

function getProfileUpdateError(error: unknown): ProfileUpdateError {
  if (!axios.isAxiosError<{ code?: unknown; message?: unknown }>(error)) {
    return { message: "Could not update your profile. Please try again." };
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
  const responseMessage = response.data?.message;
  const serverMessage = Array.isArray(responseMessage)
    ? responseMessage
        .filter((item): item is string => typeof item === "string")
        .join(" ")
    : typeof responseMessage === "string"
      ? responseMessage
      : "";

  if (code === "MOBILE_TAKEN") {
    return {
      field: "mobile",
      message: "This mobile number is already in use.",
    };
  }

  if (
    response.status === 409 &&
    (!serverMessage || /^conflict$/i.test(serverMessage.trim()))
  ) {
    return {
      field: "mobile",
      message: "This mobile number is already in use.",
    };
  }

  if (
    serverMessage &&
    !/^(bad request|validation failed)$/i.test(serverMessage)
  ) {
    const normalizedMessage = serverMessage.toLowerCase();
    const field = /full[\s_-]?name|\bname\b/.test(normalizedMessage)
      ? "fullName"
      : /mobile|phone|telephone/.test(normalizedMessage)
        ? "mobile"
        : undefined;

    return {
      field,
      message: serverMessage.replace(/\bfullName\b/g, "Full name"),
    };
  }

  if (response.status >= 500) {
    return { message: "A server error occurred. Please try again later." };
  }

  return {
    message:
      "Could not update your profile. Please check the details and try again.",
  };
}

interface ProfileSettingsProps {
  area: "customer" | "staff";
  passwordPath: string;
}

function ProfileSettings({ area, passwordPath }: ProfileSettingsProps) {
  const { user, updateUserProfile } = useAuth();
  const [fullName, setFullName] = useState(user?.fullName ?? "");
  const [mobile, setMobile] = useState(user?.mobile ?? "");
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<ProfileField, string>>
  >({});
  const [formError, setFormError] = useState<string | null>(null);

  const normalizedName = fullName.trim();
  const normalizedMobile = mobile.trim();
  const fullNameError = fieldErrors.fullName;
  const mobileFormatError =
    normalizedMobile && !mobilePattern.test(normalizedMobile)
      ? "Enter an 11-digit Bangladesh mobile number, such as 01711000001."
      : null;
  const mobileError = fieldErrors.mobile ?? mobileFormatError;
  const hasChanges =
    normalizedName !== (user?.fullName ?? "") ||
    normalizedMobile !== (user?.mobile ?? "");
  const roleLabel =
    user?.role === "ADMIN"
      ? "Administrator"
      : user?.role === "RECEPTIONIST"
        ? "Receptionist"
        : "Customer";
  const avatarLetter = (user?.fullName.trim().charAt(0) || "G").toUpperCase();

  const cancelEditing = () => {
    setFullName(user?.fullName ?? "");
    setMobile(user?.mobile ?? "");
    setFieldErrors({});
    setFormError(null);
    setIsEditing(false);
  };

  const saveProfile = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);
    setFieldErrors({});

    if (!normalizedName) {
      setFieldErrors({ fullName: "Name is required." });
      return;
    }

    if (!mobilePattern.test(normalizedMobile)) {
      return;
    }

    setIsSaving(true);

    try {
      await api.patch("/me", {
        fullName: normalizedName,
        mobile: normalizedMobile,
      });
      updateUserProfile({
        fullName: normalizedName,
        mobile: normalizedMobile,
      });
      setFullName(normalizedName);
      setMobile(normalizedMobile);
      setIsEditing(false);
      toast.success("Profile updated successfully.");
    } catch (error) {
      const profileError = getProfileUpdateError(error);

      if (profileError.field) {
        setFieldErrors({ [profileError.field]: profileError.message });
        setFormError(null);
      } else {
        setFormError(profileError.message);
      }
      toast.error(profileError.message);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <header className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:p-6">
        <div className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-xl font-bold text-emerald-800">
          {avatarLetter}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
            {area === "customer" ? "Customer portal" : "Staff console"}
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
            My profile
          </h1>
          <p className="mt-1 truncate text-sm text-slate-500">
            {user?.fullName || "Manage your personal information"}
          </p>
        </div>
        <span className="inline-flex w-fit items-center gap-2 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800">
          <ShieldCheck aria-hidden="true" size={15} />
          {roleLabel}
        </span>
      </header>

      <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center justify-between gap-4 border-b border-slate-100 px-5 py-5 sm:px-7">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Personal information
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Your profile details and contact information.
            </p>
          </div>
          {!isEditing ? (
            <button
              type="button"
              onClick={() => {
                setFormError(null);
                setFieldErrors({});
                setIsEditing(true);
              }}
              aria-label="Edit profile"
              className="inline-flex min-h-10 shrink-0 items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-800 transition hover:border-emerald-300 hover:bg-emerald-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
            >
              <Pencil aria-hidden="true" size={15} />
              <span className="hidden sm:inline">Edit profile</span>
              <span className="sm:hidden">Edit</span>
            </button>
          ) : null}
        </div>

        {isEditing ? (
          <form className="space-y-5 p-5 sm:p-7" onSubmit={saveProfile}>
            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label
                  className="mb-2 block text-sm font-medium text-slate-700"
                  htmlFor="profile-full-name"
                >
                  Full name <span className="text-rose-600">*</span>
                </label>
                <input
                  id="profile-full-name"
                  autoComplete="name"
                  value={fullName}
                  maxLength={120}
                  required
                  onChange={(event) => {
                    setFullName(event.target.value);
                    setFieldErrors((current) => ({
                      ...current,
                      fullName: undefined,
                    }));
                    setFormError(null);
                  }}
                  aria-invalid={Boolean(fullNameError)}
                  aria-describedby={
                    fullNameError ? "profile-full-name-error" : undefined
                  }
                  className={`w-full rounded-xl border bg-white px-4 py-3 text-base outline-none transition ${
                    fullNameError
                      ? "border-rose-300 bg-rose-50/40 focus:border-rose-600 focus:ring-2 focus:ring-rose-100"
                      : "border-slate-200 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
                  }`}
                />
                {fullNameError ? (
                  <p
                    id="profile-full-name-error"
                    className="mt-1.5 text-sm font-medium text-rose-700"
                    role="alert"
                  >
                    {fullNameError}
                  </p>
                ) : null}
              </div>

              <div>
                <label
                  className="mb-2 block text-sm font-medium text-slate-700"
                  htmlFor="profile-mobile"
                >
                  Mobile <span className="text-rose-600">*</span>
                </label>
                <input
                  id="profile-mobile"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  value={mobile}
                  placeholder="01711000001"
                  pattern="01[3-9][0-9]{8}"
                  maxLength={11}
                  required
                  aria-invalid={Boolean(mobileError)}
                  aria-describedby={
                    mobileError ? "profile-mobile-error" : undefined
                  }
                  onChange={(event) => {
                    setMobile(event.target.value);
                    setFieldErrors((current) => ({
                      ...current,
                      mobile: undefined,
                    }));
                  }}
                  className={`w-full rounded-xl border bg-white px-4 py-3 text-base outline-none transition ${
                    mobileError
                      ? "border-rose-300 bg-rose-50/40 focus:border-rose-600 focus:ring-2 focus:ring-rose-100"
                      : "border-slate-200 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
                  }`}
                />
                {mobileError ? (
                  <p
                    id="profile-mobile-error"
                    className="mt-1.5 text-sm font-medium text-rose-700"
                    role={fieldErrors.mobile ? "alert" : undefined}
                  >
                    {mobileError}
                  </p>
                ) : null}
              </div>
            </div>

            <dl className="grid gap-4 rounded-2xl bg-slate-50 p-4 sm:grid-cols-2 sm:p-5">
              <ProfileValue
                icon={<Mail aria-hidden="true" size={17} />}
                label="Email"
                value={user?.email ?? "Unavailable"}
                note="Email cannot be changed here."
              />
              <ProfileValue
                icon={<UserRound aria-hidden="true" size={17} />}
                label="Account role"
                value={roleLabel}
                note="Managed by the system."
              />
            </dl>

            {formError ? (
              <p
                className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
                role="alert"
              >
                {formError}
              </p>
            ) : null}

            <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={cancelEditing}
                disabled={isSaving}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
              >
                <X aria-hidden="true" size={16} />
                Cancel
              </button>
              <button
                type="submit"
                disabled={
                  isSaving ||
                  !hasChanges ||
                  !normalizedName ||
                  !mobilePattern.test(normalizedMobile)
                }
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-emerald-800 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Check aria-hidden="true" size={16} />
                {isSaving ? "Saving..." : "Save changes"}
              </button>
            </div>
          </form>
        ) : (
          <dl className="grid gap-4 p-5 sm:grid-cols-2 sm:p-7">
            <ProfileValue
              icon={<UserRound aria-hidden="true" size={17} />}
              label="Full name"
              value={user?.fullName ?? "Unavailable"}
            />
            <ProfileValue
              icon={<KeyRound aria-hidden="true" size={17} />}
              label="Mobile"
              value={user?.mobile || "Not added"}
            />
            <ProfileValue
              icon={<Mail aria-hidden="true" size={17} />}
              label="Email"
              value={user?.email ?? "Unavailable"}
              note="Email cannot be changed here."
            />
            <ProfileValue
              icon={<ShieldCheck aria-hidden="true" size={17} />}
              label="Account role"
              value={roleLabel}
              note="Managed by the system."
            />
          </dl>
        )}
      </section>

      <section className="flex flex-col gap-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="flex items-start gap-3">
          <div className="rounded-xl bg-slate-100 p-2.5 text-slate-600">
            <KeyRound aria-hidden="true" size={19} />
          </div>
          <div>
            <h2 className="font-semibold text-slate-900">Password</h2>
            <p className="mt-1 text-sm text-slate-500">
              Your current password is required to change it.
            </p>
          </div>
        </div>
        <Link
          to={passwordPath}
          className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
        >
          Change password
        </Link>
      </section>
    </div>
  );
}

function ProfileValue({
  icon,
  label,
  value,
  note,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  note?: string;
}) {
  return (
    <div className="flex min-w-0 items-start gap-3 rounded-2xl border border-slate-100 bg-white p-4">
      <span className="mt-0.5 shrink-0 text-emerald-700">{icon}</span>
      <div className="min-w-0">
        <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          {label}
        </dt>
        <dd className="mt-1 break-all text-sm font-semibold text-slate-900">
          {value}
        </dd>
        {note ? <p className="mt-1 text-xs text-slate-500">{note}</p> : null}
      </div>
    </div>
  );
}

export default ProfileSettings;
