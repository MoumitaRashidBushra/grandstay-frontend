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
  const [mobileTaken, setMobileTaken] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const normalizedName = fullName.trim();
  const normalizedMobile = mobile.trim();
  const mobileFormatError =
    normalizedMobile && !mobilePattern.test(normalizedMobile)
      ? "Enter an 11-digit Bangladesh mobile number, such as 01711000001."
      : null;
  const mobileError = mobileTaken
    ? "This mobile number is already in use."
    : mobileFormatError;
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
    setMobileTaken(false);
    setFormError(null);
    setIsEditing(false);
  };

  const saveProfile = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);
    setMobileTaken(false);

    if (!normalizedName) {
      setFormError("Name is required.");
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
      if (
        axios.isAxiosError<{ code?: string }>(error) &&
        error.response?.status === 409 &&
        error.response.data?.code === "MOBILE_TAKEN"
      ) {
        setMobileTaken(true);
        toast.error("This mobile number is already in use.");
      } else {
        setFormError("Could not update your profile. Please try again.");
        toast.error("Could not update your profile.");
      }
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
                setMobileTaken(false);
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
                    setFormError(null);
                  }}
                  className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-base outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
                />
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
                    setMobileTaken(false);
                  }}
                  className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-base outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
                />
                {mobileError ? (
                  <p
                    id="profile-mobile-error"
                    className="mt-1.5 text-sm text-rose-700"
                    role={mobileTaken ? "alert" : undefined}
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
