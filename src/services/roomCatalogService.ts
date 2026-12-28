import axios from "axios";
import api from "./api";

export type RoomStatus = "AVAILABLE" | "MAINTENANCE" | "RETIRED";

export interface RoomCategory {
  id: number;
  name: string;
  nightlyPrice: string | number;
  capacity: number;
  description: string;
  facilities: string[];
  updatedAt: string;
}

export interface CreateCategoryInput {
  name: string;
  nightlyPrice: number;
  capacity: number;
  description?: string;
  facilities?: string[];
}

export interface UpdateCategoryInput {
  categoryId: number;
  nightlyPrice?: number;
  capacity?: number;
  description?: string;
  facilities?: string[];
}

export interface HotelRoom {
  id: number;
  number: string;
  categoryId: number;
  floor: number;
  status: RoomStatus;
  statusNote: string | null;
  bookingCount: number;
  occupied: boolean;
  category: {
    id: number;
    name: string;
    nightlyPrice: string | number;
    capacity: number;
  };
}

export interface CreateRoomInput {
  number: string;
  categoryId: number;
  floor: number;
}

export interface UpdateRoomInput {
  number?: string;
  categoryId?: number;
  floor?: number;
}

export interface UpdateRoomStatusInput {
  status: RoomStatus;
  statusNote?: string;
}

export interface FutureConfirmedBooking {
  reference: string;
  leadGuestName: string;
  checkIn: string;
  checkOut: string;
}

export interface UpdateRoomStatusResponse extends HotelRoom {
  warnings?: {
    futureConfirmedBookings: FutureConfirmedBooking[];
  };
}

export interface RoomDraft {
  number: string;
  categoryId: number;
  floor: number;
  status: RoomStatus;
  statusNote: string;
}

export const formatTaka = (value: string | number): string => {
  const amount = Number(value);

  if (!Number.isFinite(amount)) {
    return "—";
  }

  return `৳${amount.toLocaleString("en-IN", {
    minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
};

export const catalogErrorMessage = (
  error: unknown,
  fallback: string,
): string => {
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

  return fallback;
};

export const listCategories = async (): Promise<RoomCategory[]> => {
  const response = await api.get<RoomCategory[]>("/categories");

  return response.data;
};

// Fetch one category from the public catalog for the room detail screen.
export const getCategory = async (id: number): Promise<RoomCategory> => {
  const response = await api.get<RoomCategory>(`/categories/${id}`);

  return response.data;
};

export const createCategory = async (
  input: CreateCategoryInput,
): Promise<RoomCategory> => {
  const response = await api.post<RoomCategory>("/categories", input);

  return response.data;
};

export const updateCategory = async (
  input: UpdateCategoryInput,
): Promise<RoomCategory> => {
  const response = await api.patch<RoomCategory>("/categories", input);

  return response.data;
};

export const deleteCategory = async (
  id: number,
): Promise<{ message: string; id: number }> => {
  const response = await api.delete<{ message: string; id: number }>(
    `/categories/${id}`,
  );

  return response.data;
};

export const listRooms = async (): Promise<HotelRoom[]> => {
  const response = await api.get<HotelRoom[]>("/admin/rooms");

  return response.data.map((room) => ({
    ...room,
    bookingCount: room.bookingCount ?? 0,
    occupied: Boolean(room.occupied),
    statusNote: room.statusNote ?? null,
  }));
};

export const createRoom = async (
  input: CreateRoomInput,
): Promise<HotelRoom> => {
  const response = await api.post<HotelRoom>("/admin/rooms", input);

  return response.data;
};

export const updateRoom = async (
  id: number,
  input: UpdateRoomInput,
): Promise<HotelRoom> => {
  const response = await api.patch<HotelRoom>(`/admin/rooms/${id}`, input);

  return response.data;
};

export const deleteRoom = async (
  id: number,
): Promise<{ message: string; id: number }> => {
  const response = await api.delete<{ message: string; id: number }>(
    `/admin/rooms/${id}`,
  );

  return response.data;
};

export const updateRoomStatus = async (
  id: number,
  input: UpdateRoomStatusInput,
): Promise<UpdateRoomStatusResponse> => {
  const response = await api.post<UpdateRoomStatusResponse>(
    `/admin/rooms/${id}/status`,
    input,
  );

  return response.data;
};
