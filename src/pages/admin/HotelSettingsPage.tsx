import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import axios from "axios";
import {
  Building2,
  CalendarClock,
  Clock,
  Globe,
  Hotel,
  Mail,
  MapPin,
  Phone,
  Save,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import { useState, type ChangeEvent, type FormEvent } from "react";
import MetricCard from "../../components/MetricCard";
import PageHeader from "../../components/PageHeader";
import {
  getHotelSettings,
  updateHotelSettings,
} from "../../services/hotelSettingsService";
import type {
  HotelSettings,
  UpdateHotelSettingsInput,
} from "../../services/hotelSettingsService";

const hotelSettingsQueryKey = ["hotel-settings"] as const;
const editableFields: (keyof UpdateHotelSettingsInput)[] = [
  "name",
  "address",
  "phone",
  "email",
  "checkinTime",
  "checkoutTime",
];

const emptyFormValues: UpdateHotelSettingsInput = {
  name: "",
  address: "",
  phone: "",
  email: "",
  checkinTime: "",
  checkoutTime: "",
  timezone: "",
};

function HotelSettingsPage() {
  const queryClient = useQueryClient();
  const settingsQuery = useQuery({
    queryKey: hotelSettingsQueryKey,
    queryFn: getHotelSettings,
  });
  const [editedValues, setEditedValues] = useState<
    Partial<UpdateHotelSettingsInput>
  >({});
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const settings = settingsQuery.data;
  const formValues = settings
    ? { ...toFormValues(settings), ...editedValues }
    : emptyFormValues;

  const saveMutation = useMutation({
    mutationFn: updateHotelSettings,
    onSuccess: async (updatedSettings) => {
      queryClient.setQueryData(hotelSettingsQueryKey, updatedSettings);
      setEditedValues({});
      setSaveSuccess(true);
      setSaveError(null);
      await queryClient.invalidateQueries({
        queryKey: hotelSettingsQueryKey,
      });
    },
    onError: (error: unknown) => {
      setSaveSuccess(false);
      setSaveError(getErrorMessage(error));
    },
  });

  const isDirty =
    settings !== undefined &&
    editableFields.some((field) => formValues[field] !== settings[field]);

  const handleChange = (
    field: keyof UpdateHotelSettingsInput,
    event: ChangeEvent<HTMLInputElement>,
  ) => {
    setEditedValues((current) => ({ ...current, [field]: event.target.value }));
    setSaveSuccess(false);
    setSaveError(null);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaveSuccess(false);
    setSaveError(null);
    saveMutation.mutate(formValues);
  };

  return (
    <div className="mx-auto max-w-7xl space-y-7">
      <PageHeader
        eyebrow="Hotel Management"
        title="Hotel Settings"
        description="Manage your hotel's details and standard booking times."
        action={
          <button
            type="submit"
            form="hotel-settings-form"
            disabled={!settings || !isDirty || saveMutation.isPending}
            className="flex items-center gap-2 self-start rounded-xl bg-emerald-800 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 disabled:cursor-not-allowed disabled:opacity-50 sm:self-auto"
          >
            <Save size={17} />
            {saveMutation.isPending ? "Saving..." : "Save Changes"}
          </button>
        }
      />

      {saveError ? (
        <p
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {saveError}
        </p>
      ) : null}

      {saveSuccess ? (
        <p
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
        >
          Hotel settings saved successfully.
        </p>
      ) : null}

      {settingsQuery.isPending ? (
        <section
          role="status"
          className="rounded-2xl border border-slate-200 bg-white px-5 py-12 text-center text-sm text-slate-500 shadow-sm"
        >
          Loading hotel settings...
        </section>
      ) : settingsQuery.isError || !settings ? (
        <section className="rounded-2xl border border-red-200 bg-white px-5 py-12 text-center shadow-sm">
          <p role="alert" className="text-sm text-red-700">
            Could not load hotel settings.
          </p>
          <button
            type="button"
            onClick={() => void settingsQuery.refetch()}
            className="mt-4 rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
          >
            Try again
          </button>
        </section>
      ) : (
        <>
          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <MetricCard
              title="Check-in Time"
              value={settings.checkinTime}
              description="Standard arrival time"
              icon={CalendarClock}
            />
            <MetricCard
              title="Check-out Time"
              value={settings.checkoutTime}
              description="Standard departure time"
              icon={Clock}
            />
            <MetricCard
              title="Timezone"
              value={settings.timezone}
              description="Hotel local time"
              icon={Globe}
            />
            <MetricCard
              title="Currency"
              value="BDT (৳)"
              description="Hotel booking currency"
              icon={Wallet}
            />
          </section>

          <form
            id="hotel-settings-form"
            className="space-y-7"
            onSubmit={handleSubmit}
          >
            <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <SectionHeading
                icon={Hotel}
                title="Hotel Information"
                description="Update the hotel's name and contact details."
              />

              <div className="grid gap-5 p-5 sm:grid-cols-2 sm:p-6">
                <SettingsField
                  id="hotel-name"
                  label="Hotel Name"
                  value={formValues.name}
                  icon={Building2}
                  maxLength={120}
                  onChange={(event) => handleChange("name", event)}
                />
                <SettingsField
                  id="hotel-email"
                  label="Contact Email"
                  type="email"
                  value={formValues.email}
                  icon={Mail}
                  maxLength={254}
                  onChange={(event) => handleChange("email", event)}
                />
                <SettingsField
                  id="hotel-phone"
                  label="Contact Number"
                  type="tel"
                  value={formValues.phone}
                  icon={Phone}
                  maxLength={20}
                  onChange={(event) => handleChange("phone", event)}
                />
                <SettingsField
                  id="hotel-address"
                  label="Hotel Address"
                  value={formValues.address}
                  icon={MapPin}
                  maxLength={255}
                  onChange={(event) => handleChange("address", event)}
                />
              </div>
            </section>

            <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <SectionHeading
                icon={CalendarClock}
                title="Booking Configuration"
                description="These standard times appear on new booking confirmations."
                iconClassName="bg-blue-50 text-blue-800"
              />

              <div className="grid gap-5 p-5 sm:grid-cols-2 sm:p-6">
                <SettingsField
                  id="hotel-checkin-time"
                  label="Check-in Time"
                  type="time"
                  value={formValues.checkinTime}
                  icon={Clock}
                  onChange={(event) => handleChange("checkinTime", event)}
                />
                <SettingsField
                  id="hotel-checkout-time"
                  label="Check-out Time"
                  type="time"
                  value={formValues.checkoutTime}
                  icon={Clock}
                  onChange={(event) => handleChange("checkoutTime", event)}
                />
              </div>
            </section>

            <section className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-5">
              <div className="rounded-xl bg-violet-50 p-2.5 text-violet-800">
                <ShieldCheck size={20} />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-emerald-950">
                  Regional Settings
                </h2>
                <p className="mt-1 text-xs leading-5 text-slate-500">
                  Timezone: {formValues.timezone}. Times use the hotel's local
                  timezone.
                </p>
              </div>
            </section>
          </form>
        </>
      )}
    </div>
  );
}

function toFormValues(settings: HotelSettings): UpdateHotelSettingsInput {
  return {
    name: settings.name,
    address: settings.address,
    phone: settings.phone,
    email: settings.email,
    checkinTime: settings.checkinTime,
    checkoutTime: settings.checkoutTime,
    timezone: settings.timezone,
  };
}

function getErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const message = error.response?.data?.message;

    if (Array.isArray(message)) {
      return message.join(" ");
    }

    if (typeof message === "string") {
      return message;
    }
  }

  return "Could not save hotel settings. Please try again.";
}

function SectionHeading({
  icon: Icon,
  title,
  description,
  iconClassName = "bg-emerald-50 text-emerald-800",
}: {
  icon: typeof Hotel;
  title: string;
  description: string;
  iconClassName?: string;
}) {
  return (
    <div className="flex items-center gap-3 border-b border-slate-200 px-5 py-5 sm:px-6">
      <div className={`rounded-xl p-3 ${iconClassName}`}>
        <Icon size={21} />
      </div>
      <div>
        <h2 className="font-semibold text-emerald-950">{title}</h2>
        <p className="mt-1 text-xs text-slate-500">{description}</p>
      </div>
    </div>
  );
}

function SettingsField({
  id,
  label,
  value,
  icon: Icon,
  onChange,
  type = "text",
  maxLength,
}: {
  id: string;
  label: string;
  value: string;
  icon: typeof Building2;
  onChange: (event: ChangeEvent<HTMLInputElement>) => void;
  type?: "text" | "email" | "tel" | "time";
  maxLength?: number;
}) {
  return (
    <div>
      <label
        htmlFor={id}
        className="mb-2 block text-sm font-medium text-slate-700"
      >
        {label}
      </label>
      <div className="relative">
        <Icon
          aria-hidden="true"
          size={17}
          className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
        />
        <input
          id={id}
          type={type}
          value={value}
          onChange={onChange}
          maxLength={maxLength}
          required
          className="w-full rounded-xl border border-slate-200 bg-white py-3 pl-10 pr-3 text-sm outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
        />
      </div>
    </div>
  );
}

export default HotelSettingsPage;
