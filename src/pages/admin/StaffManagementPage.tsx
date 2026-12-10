import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import axios from "axios";
import {
  Plus,
  Search,
  ShieldCheck,
  UserCheck,
  UserCog,
  UserRound,
  Users,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import Swal from "sweetalert2";
import StaffAccountDialog from "../../components/admin/StaffAccountDialog";
import PageHeader from "../../components/PageHeader";
import { useAuth } from "../../hooks/useAuth";
import type {
  CreateStaffInput,
  StaffAccount,
  UpdateStaffInput,
} from "../../services/staffService";
import {
  createStaff,
  listCustomers,
  listStaff,
  resetAccountPassword,
  updateCustomer,
  updateStaff,
} from "../../services/staffService";

const staffRoles = ["ADMIN", "RECEPTIONIST"] as const;

type AccountDirectory = "staff" | "customers";

type DialogState =
  { mode: "create" } | { mode: "edit"; account: StaffAccount } | null;

function StaffManagementPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const directory: AccountDirectory =
    searchParams.get("view") === "customers" ? "customers" : "staff";
  const [search, setSearch] = useState("");
  const [role, setRole] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [dialog, setDialog] = useState<DialogState>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [pendingId, setPendingId] = useState<string | null>(null);

  const changeDirectory = (nextDirectory: AccountDirectory) => {
    if (nextDirectory === directory) {
      return;
    }

    setSearch("");
    setRole("");

    const nextSearchParams = new URLSearchParams(searchParams);

    if (nextDirectory === "customers") {
      nextSearchParams.set("view", "customers");
    } else {
      nextSearchParams.delete("view");
    }

    setSearchParams(nextSearchParams, { replace: true });
  };

  useEffect(() => {
    const timer = window.setTimeout(
      () => setDebouncedSearch(search.trim()),
      300,
    );

    return () => window.clearTimeout(timer);
  }, [search]);

  const staffQuery = useQuery({
    queryKey: ["admin-staff", debouncedSearch, role],
    queryFn: () =>
      listStaff({
        search: debouncedSearch,
        role: role === "ADMIN" || role === "RECEPTIONIST" ? role : "",
      }),
    enabled: directory === "staff",
    placeholderData: keepPreviousData,
  });

  const customerQuery = useQuery({
    queryKey: ["admin-customers", debouncedSearch],
    queryFn: () => listCustomers({ search: debouncedSearch }),
    enabled: directory === "customers",
    placeholderData: keepPreviousData,
  });

  const refreshStaff = async () => {
    await queryClient.invalidateQueries({ queryKey: ["admin-staff"] });
    await queryClient.invalidateQueries({ queryKey: ["admin-customers"] });
  };

  const createMutation = useMutation({
    mutationFn: (input: CreateStaffInput) => createStaff(input),
    onSuccess: async () => {
      await refreshStaff();
      setDialog(null);
      setFormError(null);
    },
    onError: (error: unknown) => {
      setFormError(apiErrorMessage(error, "Could not create this account."));
    },
  });

  const updateMutation = useMutation({
    mutationFn: async (variables: {
      id: string;
      input: UpdateStaffInput & { password?: string };
      accountKind: "staff" | "customers";
    }) => {
      const { password, ...profile } = variables.input;
      const updated =
        variables.accountKind === "staff"
          ? await updateStaff(variables.id, profile)
          : await updateCustomer(variables.id, profile);

      if (password) {
        await resetAccountPassword(
          variables.accountKind,
          variables.id,
          password,
        );
      }

      return updated;
    },
    onSuccess: async () => {
      await refreshStaff();
      setDialog(null);
      setFormError(null);
      setPendingId(null);
    },
    onError: (error: unknown) => {
      setFormError(apiErrorMessage(error, "Could not update this account."));
      setPendingId(null);
    },
  });

  const summary = staffQuery.data?.summary;
  const customerSummary = customerQuery.data?.summary;
  const overviewCards =
    directory === "customers"
      ? [
          {
            label: "Total Customers",
            value: customerSummary ? String(customerSummary.total) : "—",
            icon: Users,
            color: "bg-emerald-500",
          },
          {
            label: "Active Accounts",
            value: customerSummary ? String(customerSummary.active) : "—",
            icon: UserCheck,
            color: "bg-blue-500",
          },
          {
            label: "Inactive Accounts",
            value: customerSummary
              ? String(customerSummary.total - customerSummary.active)
              : "—",
            icon: UserRound,
            color: "bg-slate-400",
          },
        ]
      : [
          {
            label: "Total Staff",
            value: summary ? String(summary.total) : "—",
            icon: Users,
            color: "bg-emerald-500",
          },
          {
            label: "Administrators",
            value: summary ? String(summary.admins) : "—",
            icon: ShieldCheck,
            color: "bg-violet-500",
          },
          {
            label: "Receptionists",
            value: summary ? String(summary.receptionists) : "—",
            icon: UserRound,
            color: "bg-blue-500",
          },
          {
            label: "Active Accounts",
            value: summary ? String(summary.active) : "—",
            icon: UserCheck,
            color: "bg-amber-500",
          },
        ];

  const clearFilters = () => {
    setSearch("");
    setRole("");
  };

  const changeStatus = async (account: StaffAccount) => {
    // Require confirmation before deactivating an account.
    if (account.isActive) {
      const result = await Swal.fire({
        title: `Deactivate ${account.fullName}?`,
        text: "This account will lose access to GrandStay until it is activated again.",
        icon: "warning",
        showCancelButton: true,
        confirmButtonText: "Yes, deactivate",
        cancelButtonText: "Keep active",
        confirmButtonColor: "#b91c1c",
        cancelButtonColor: "#64748b",
        reverseButtons: true,
        focusCancel: true,
      });

      // Stop if the administrator cancels the confirmation.
      if (!result.isConfirmed) {
        return;
      }
    }

    setFormError(null);
    setPendingId(account.id);

    updateMutation.mutate({
      id: account.id,
      accountKind: directory,
      input: { isActive: !account.isActive },
    });
  };

  const activeQuery = directory === "staff" ? staffQuery : customerQuery;
  const accounts =
    directory === "staff"
      ? (staffQuery.data?.staff ?? [])
      : (customerQuery.data?.customers ?? []);

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <PageHeader
        eyebrow="Hotel Management"
        title="Accounts"
        description={
          directory === "staff"
            ? "Create receptionist accounts and manage staff access."
            : "Review registered customers and manage their account access."
        }
      />

      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div
          role="group"
          aria-label="Account type"
          className="inline-flex w-fit rounded-xl border border-slate-200 bg-slate-50 p-1"
        >
          <button
            type="button"
            aria-pressed={directory === "staff"}
            onClick={() => changeDirectory("staff")}
            className={`min-w-24 rounded-lg px-4 py-2.5 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 ${
              directory === "staff"
                ? "bg-emerald-800 text-white shadow-sm"
                : "text-slate-600 hover:bg-white hover:text-emerald-900"
            }`}
          >
            Staff
          </button>
          <button
            type="button"
            aria-pressed={directory === "customers"}
            onClick={() => changeDirectory("customers")}
            className={`min-w-24 rounded-lg px-4 py-2.5 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 ${
              directory === "customers"
                ? "bg-emerald-800 text-white shadow-sm"
                : "text-slate-600 hover:bg-white hover:text-emerald-900"
            }`}
          >
            Customers
          </button>
        </div>
        {directory === "staff" ? (
          <button
            type="button"
            onClick={() => {
              setFormError(null);
              setDialog({ mode: "create" });
            }}
            className="flex items-center justify-center gap-2 self-start rounded-xl bg-emerald-800 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 sm:self-auto"
          >
            <Plus size={18} />
            Add Receptionist
          </button>
        ) : null}
      </div>

      <section>
        <h2 className="mb-3 text-lg font-semibold text-emerald-950">
          Account Overview
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {overviewCards.map((item) => (
            <article
              key={item.label}
              className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
            >
              <div className="flex items-center gap-2">
                <span className={`size-2.5 rounded-full ${item.color}`} />
                <p className="text-sm text-slate-500">{item.label}</p>
              </div>
              <div className="mt-2 flex items-center justify-between">
                <p className="text-2xl font-bold text-emerald-950">
                  {item.value}
                </p>
                <item.icon size={20} className="text-slate-400" />
              </div>
            </article>
          ))}
        </div>
      </section>

      {activeQuery.isError ? (
        <p
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {apiErrorMessage(activeQuery.error, "Could not load accounts.")}
        </p>
      ) : null}

      {formError && !dialog ? (
        <p
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {formError}
        </p>
      ) : null}

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col justify-between gap-3 px-5 py-4 sm:flex-row sm:items-center sm:px-6">
          <div>
            <h2 className="font-semibold text-emerald-950">
              {directory === "staff" ? "Staff Directory" : "Customer Directory"}
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              {directory === "staff"
                ? "Manage staff profiles and access information."
                : "Manage customer profiles and account access."}
            </p>
          </div>
          <span className="flex items-center gap-2 self-start rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-700">
            <Users size={14} />
            {accounts.length} shown
          </span>
        </div>

        <div
          className={`grid gap-3 border-y border-slate-100 bg-slate-50/60 p-4 sm:items-end sm:px-6 ${
            directory === "staff"
              ? "sm:grid-cols-[minmax(0,1.5fr)_minmax(12rem,1fr)_auto]"
              : "sm:grid-cols-[minmax(0,1fr)_auto]"
          }`}
        >
          <div>
            <label
              htmlFor="staff-search"
              className="mb-1.5 block text-xs font-medium text-slate-600"
            >
              {directory === "staff" ? "Search Staff" : "Search Customers"}
            </label>
            <div className="relative">
              <Search
                size={17}
                aria-hidden="true"
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                id="staff-search"
                type="text"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search by name or email..."
                className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-3 text-sm outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
              />
            </div>
          </div>
          {directory === "staff" ? (
            <div>
              <label
                htmlFor="staff-role"
                className="mb-1.5 block text-xs font-medium text-slate-600"
              >
                Staff Role
              </label>
              <select
                id="staff-role"
                value={role}
                onChange={(event) => setRole(event.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
              >
                <option value="">All Roles</option>
                {staffRoles.map((item) => (
                  <option key={item} value={item}>
                    {item === "ADMIN" ? "Admin" : "Receptionist"}
                  </option>
                ))}
              </select>
            </div>
          ) : null}
          <button
            type="button"
            onClick={clearFilters}
            className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
          >
            <X size={16} aria-hidden="true" />
            Clear Filters
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-176 text-left text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500">
              <tr>
                <th className="px-5 py-4 font-semibold">
                  {directory === "staff" ? "Staff Member" : "Customer"}
                </th>
                <th className="px-5 py-4 font-semibold">Email Address</th>
                <th className="px-5 py-4 font-semibold">Account Role</th>
                <th className="px-5 py-4 font-semibold">Account Status</th>
                <th className="px-5 py-4 text-center font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody>
              {activeQuery.isLoading ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-5 py-16 text-center text-sm text-slate-500"
                  >
                    Loading {directory === "staff" ? "staff" : "customers"}...
                  </td>
                </tr>
              ) : accounts.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-16 text-center">
                    <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-slate-50">
                      <UserCog size={27} className="text-slate-300" />
                    </div>
                    <p className="mt-4 font-medium text-slate-700">
                      {directory === "staff"
                        ? "No staff members found"
                        : "No customers found"}
                    </p>
                    <p className="mx-auto mt-1 max-w-sm text-xs leading-5 text-slate-400">
                      {directory === "staff"
                        ? "Try another search, or add a staff member."
                        : "Try another search or clear the filters."}
                    </p>
                  </td>
                </tr>
              ) : (
                accounts.map((member) => {
                  const isSelf = member.id === user?.id;

                  return (
                    <tr key={member.id} className="border-t border-slate-100">
                      <td className="px-5 py-4">
                        <p className="font-medium text-emerald-950">
                          {member.fullName}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-400">
                          {member.mobile ?? "No mobile"}
                        </p>
                      </td>
                      <td className="px-5 py-4 text-slate-600">
                        {member.email}
                      </td>
                      <td className="px-5 py-4">
                        <span
                          className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                            member.role === "ADMIN"
                              ? "bg-violet-50 text-violet-700"
                              : "bg-blue-50 text-blue-700"
                          }`}
                        >
                          {member.role === "ADMIN"
                            ? "Admin"
                            : member.role === "CUSTOMER"
                              ? "Customer"
                              : "Receptionist"}
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        <span
                          className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                            member.isActive
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-slate-100 text-slate-500"
                          }`}
                        >
                          {member.isActive ? "Active" : "Inactive"}
                        </span>
                        {member.mustResetPw ? (
                          <p className="mt-1 text-xs text-amber-700">
                            Password reset required
                          </p>
                        ) : null}
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex justify-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setFormError(null);
                              setDialog({ mode: "edit", account: member });
                            }}
                            className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            disabled={isSelf || pendingId === member.id}
                            title={
                              isSelf
                                ? "You cannot change your own account status"
                                : undefined
                            }
                            onClick={() => changeStatus(member)}
                            className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            {member.isActive ? "Deactivate" : "Activate"}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {dialog ? (
        <StaffAccountDialog
          key={dialog.mode === "edit" ? dialog.account.id : "create"}
          mode={dialog.mode}
          account={dialog.mode === "edit" ? dialog.account : undefined}
          currentUserId={user?.id}
          isSubmitting={createMutation.isPending || updateMutation.isPending}
          errorMessage={formError}
          onClose={() => {
            if (!createMutation.isPending && !updateMutation.isPending) {
              setDialog(null);
              setFormError(null);
            }
          }}
          onCreate={(input) => {
            setFormError(null);
            createMutation.mutate(input);
          }}
          onUpdate={(input) => {
            if (dialog.mode !== "edit") {
              return;
            }

            setFormError(null);
            updateMutation.mutate({
              id: dialog.account.id,
              accountKind: directory,
              input,
            });
          }}
        />
      ) : null}
    </div>
  );
}

function apiErrorMessage(error: unknown, fallback: string): string {
  if (!axios.isAxiosError(error)) {
    return fallback;
  }

  const message = error.response?.data?.message;

  if (Array.isArray(message)) {
    return message.join(" ");
  }

  if (typeof message === "string") {
    return message;
  }

  if (error.response?.status === 403) {
    return "You do not have permission to manage this account.";
  }

  return fallback;
}

export default StaffManagementPage;
