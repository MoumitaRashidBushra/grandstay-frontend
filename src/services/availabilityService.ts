import axios from "axios";
import api from "./api";

export interface AvailableCategory {
  id: number;
  name: string;
  nightlyPrice: string;
  capacity: number;
  description: string;
  facilities: string[];
  nights: number;
  total: string;
  freeRooms: number;
}

export interface AvailabilityResult {
  checkIn: string;
  checkOut: string;
  guests: number;
  nights: number;
  categories: AvailableCategory[];
}

export interface AvailabilitySearch {
  checkIn: string;
  checkOut: string;
  guests: number;
}

export const searchAvailability = async (
  search: AvailabilitySearch,
): Promise<AvailabilityResult> => {
  const response = await api.get<AvailabilityResult>("/availability", {
    params: {
      checkIn: search.checkIn,
      checkOut: search.checkOut,
      guests: search.guests,
    },
    timeout: 15000,
  });

  return response.data;
};

export const availabilityErrorMessage = (
  error: unknown,
  fallback: string,
): string => {
  if (!axios.isAxiosError(error)) {
    return fallback;
  }

  // Network failure: the server did not return an HTTP response.
  if (!error.response) {
    return "Unable to connect to GrandStay. Please check your internet connection and try again.";
  }

  const message = error.response.data?.message;

  if (Array.isArray(message)) {
    return message.join(" ");
  }

  if (typeof message === "string" && message.length > 0) {
    return message;
  }

  return fallback;
};
