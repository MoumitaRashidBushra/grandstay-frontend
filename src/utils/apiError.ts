import axios from "axios";

export function getApiErrorMessage(error: unknown, fallback: string): string {
  if (!axios.isAxiosError(error)) {
    return fallback;
  }

  // No HTTP response means a network-level failure.
  if (!error.response) {
    if (error.code === "ECONNABORTED" || error.code === "ETIMEDOUT") {
      return "The request took too long. Please try again.";
    }

    return "Unable to connect to GrandStay. Please check your internet connection and try again.";
  }

  const message = error.response.data?.message;

  if (Array.isArray(message)) {
    return message.join(" ");
  }

  if (typeof message === "string" && message.length > 0) {
    return message;
  }

  if (error.response.status >= 500) {
    return "Something went wrong on our server. Please try again later.";
  }

  return fallback;
}
