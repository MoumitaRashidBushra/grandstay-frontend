import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { AlertCircle, X } from "lucide-react";

type ErrorModalOptions = {
  title?: string;
  message: string;
  confirmText?: string;
  onConfirm?: () => void | Promise<void>;
};

type ErrorModalContextValue = {
  showError: (options: ErrorModalOptions) => void;
  closeError: () => void;
};

const ErrorModalContext = createContext<ErrorModalContextValue | null>(null);

export function ErrorModalProvider({ children }: { children: ReactNode }) {
  const [modal, setModal] = useState<ErrorModalOptions | null>(null);

  const showError = useCallback((options: ErrorModalOptions) => {
    setModal(options);
  }, []);

  const closeError = useCallback(() => setModal(null), []);

  const value = useMemo(
    () => ({ showError, closeError }),
    [showError, closeError],
  );

  const handleConfirm = async () => {
    const callback = modal?.onConfirm;
    setModal(null);
    await callback?.();
  };

  return (
    <ErrorModalContext.Provider value={value}>
      {children}
      {modal && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-[3px]"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeError();
          }}
        >
          <section
            aria-labelledby="error-modal-title"
            aria-describedby="error-modal-message"
            aria-modal="true"
            role="alertdialog"
            className="relative w-full max-w-md rounded-2xl bg-white p-7 text-center shadow-2xl ring-1 ring-black/5 sm:p-8"
          >
            <button
              type="button"
              aria-label="Close error dialog"
              onClick={closeError}
              className="absolute right-4 top-4 rounded-full p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
            >
              <X size={19} />
            </button>

            <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-full bg-rose-50 text-rose-600">
              <AlertCircle size={30} strokeWidth={1.8} />
            </div>

            <h2
              id="error-modal-title"
              className="font-serif text-2xl font-semibold text-slate-900"
            >
              {modal.title ?? "Something went wrong"}
            </h2>
            <p
              id="error-modal-message"
              className="mx-auto mt-3 max-w-sm text-sm leading-6 text-slate-600"
            >
              {modal.message}
            </p>

            <button
              type="button"
              onClick={handleConfirm}
              className="mt-7 w-full rounded-xl bg-rose-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-rose-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600"
            >
              {modal.confirmText ?? "Got it"}
            </button>
          </section>
        </div>
      )}
    </ErrorModalContext.Provider>
  );
}

export function useErrorModal() {
  const context = useContext(ErrorModalContext);
  if (!context) {
    throw new Error("useErrorModal must be used within ErrorModalProvider");
  }
  return context;
}
