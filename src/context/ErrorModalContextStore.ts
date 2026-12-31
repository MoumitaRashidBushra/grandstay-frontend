import { createContext, useContext } from "react";

type ErrorModalContextValue = {
  showError: (options: {
    title?: string;
    message: string;
    confirmText?: string;
    onConfirm?: () => void | Promise<void>;
  }) => void;
  closeError: () => void;
};

export const ErrorModalContext = createContext<ErrorModalContextValue | null>(
  null,
);

export function useErrorModal() {
  const context = useContext(ErrorModalContext);

  if (!context) {
    throw new Error("useErrorModal must be used within ErrorModalProvider");
  }

  return context;
}
