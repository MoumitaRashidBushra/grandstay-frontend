import { useCallback, useEffect, useRef, useState } from "react";
import { useErrorModal } from "../context/ErrorModalContextStore";
import { getApiErrorMessage } from "../utils/apiError";

type UseApiQueryErrorOptions = {
  enabled?: boolean;
  isError: boolean;
  error: unknown;
  title: string;
  fallbackMessage: string;
  onRetry?: () => Promise<unknown>;
};

export function useApiQueryError({
  enabled = true,
  isError,
  error,
  title,
  fallbackMessage,
  onRetry,
}: UseApiQueryErrorOptions) {
  const { showError } = useErrorModal();

  const [isOnline, setIsOnline] = useState(
    () => typeof navigator === "undefined" || navigator.onLine,
  );

  const hasShownModal = useRef(false);

  // Track browser connectivity.
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
    };

    const handleOffline = () => {
      setIsOnline(false);
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  const handleRetry = useCallback(async () => {
    if (!navigator.onLine) return;

    hasShownModal.current = false;
    await onRetry?.();
  }, [onRetry]);

  // Display one consistent error modal when this query is active.
  useEffect(() => {
    if (!enabled) return;

    const isOffline = !isOnline;

    // Reset the modal guard after the query recovers.
    if (!isOffline && !isError) {
      hasShownModal.current = false;
      return;
    }

    if (hasShownModal.current) return;

    hasShownModal.current = true;

    showError({
      title,
      message: isOffline
        ? "You appear to be offline. Please check your internet connection and try again."
        : getApiErrorMessage(error, fallbackMessage),
      confirmText: "Try again",
      onConfirm: handleRetry,
    });
  }, [
    enabled,
    isOnline,
    isError,
    error,
    title,
    fallbackMessage,
    showError,
    handleRetry,
  ]);
}
