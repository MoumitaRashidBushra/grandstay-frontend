import api from "./api";

export interface HotelSettings {
  id: number;
  name: string;
  address: string;
  phone: string;
  email: string;
  checkinTime: string;
  checkoutTime: string;
  timezone: string;
}

export type UpdateHotelSettingsInput = Omit<HotelSettings, "id">;

export const getHotelSettings = async (): Promise<HotelSettings> => {
  const response = await api.get<HotelSettings>("/settings");

  return response.data;
};

export const updateHotelSettings = async (
  settings: UpdateHotelSettingsInput,
): Promise<HotelSettings> => {
  const response = await api.put<HotelSettings>("/settings", settings);

  return response.data;
};
