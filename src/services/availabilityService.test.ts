
import { availabilityErrorMessage } from "./availabilityService";

jest.mock("./api", () => ({
  __esModule: true,
  default: {
    get: jest.fn(),
  },
}));

// Create an Axios-like error for testing different response scenarios.
const createAxiosError = (response?: {
  data?: { message?: string | string[] };
  status?: number;
}) =>
  Object.assign(new Error("Request failed"), {
    isAxiosError: true,
    response,
  });

describe("availabilityErrorMessage", () => {
  const fallback = "Could not search availability.";

  it("shows a clear message when the network connection fails", () => {
    const error = createAxiosError();

    expect(availabilityErrorMessage(error, fallback)).toBe(
      "Unable to connect to GrandStay. Please check your internet connection and try again.",
    );
  });

  it("displays backend validation messages", () => {
    const error = createAxiosError({
      data: {
        message: ["Invalid check-in date", "Invalid guest count"],
      },
      status: 400,
    });

    expect(availabilityErrorMessage(error, fallback)).toBe(
      "Invalid check-in date Invalid guest count",
    );
  });

  it("displays a backend HTTP error message", () => {
    const error = createAxiosError({
      data: {
        message: "Availability service is unavailable.",
      },
      status: 503,
    });

    expect(availabilityErrorMessage(error, fallback)).toBe(
      "Availability service is unavailable.",
    );
  });

  it("uses the fallback when the backend response has no message", () => {
    const error = createAxiosError({
      data: {},
      status: 500,
    });

    expect(availabilityErrorMessage(error, fallback)).toBe(fallback);
  });

  it("uses the fallback for non-Axios errors", () => {
    const error = new Error("Unexpected application error");

    expect(availabilityErrorMessage(error, fallback)).toBe(fallback);
  });
});
