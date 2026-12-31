import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import {
  getTodayDateInputValue,
  isValidDateInputValue,
} from "../../utils/date";

interface DatePickerProps {
  id: string;
  value: string;
  onChange: (value: string) => void;
  label?: string;
  minDate?: string;
  required?: boolean;
  className?: string;
}

interface PopupPosition {
  top: number;
  left: number;
  width: number;
}

function parseDate(value: string): Date | null {
  if (!isValidDateInputValue(value)) return null;

  const [year, month, day] = value.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

function formatDate(date: Date): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function DatePicker({
  id,
  value,
  onChange,
  label,
  minDate,
  required = false,
  className = "",
}: DatePickerProps) {
  const today = getTodayDateInputValue();
  const pickerRef = useRef<HTMLDivElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [popupPosition, setPopupPosition] = useState<PopupPosition | null>(
    null,
  );

  const [visibleMonth, setVisibleMonth] = useState(() => {
    const initialDate =
      parseDate(value) ?? parseDate(minDate ?? "") ?? parseDate(today)!;

    return new Date(
      Date.UTC(initialDate.getUTCFullYear(), initialDate.getUTCMonth(), 1),
    );
  });

  useEffect(() => {
    if (!isOpen) return;

    const handleOutsideClick = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        !pickerRef.current?.contains(target) &&
        !popupRef.current?.contains(target)
      ) {
        setIsOpen(false);
      }
    };

    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, [isOpen]);

  // Render the calendar in a body-level portal so parent sections with
  // overflow-hidden (such as the homepage hero) cannot clip it.
  useLayoutEffect(() => {
    if (!isOpen) {
      setPopupPosition(null);
      return;
    }

    const updatePosition = () => {
      const anchor = pickerRef.current?.getBoundingClientRect();
      const popup = popupRef.current;
      if (!anchor || !popup) return;

      const viewportPadding = 8;
      const width = Math.min(288, window.innerWidth - viewportPadding * 2);
      const height = Math.min(
        popup.getBoundingClientRect().height,
        window.innerHeight - viewportPadding * 2,
      );
      const spaceBelow = window.innerHeight - anchor.bottom;
      const spaceAbove = anchor.top;
      const openAbove =
        spaceBelow < height + viewportPadding && spaceAbove > spaceBelow;

      const maxLeft = Math.max(
        viewportPadding,
        window.innerWidth - width - viewportPadding,
      );
      const left = Math.min(Math.max(anchor.left, viewportPadding), maxLeft);
      const desiredTop = openAbove
        ? anchor.top - height - viewportPadding
        : anchor.bottom + viewportPadding;
      const maxTop = Math.max(
        viewportPadding,
        window.innerHeight - height - viewportPadding,
      );
      const top = Math.min(Math.max(desiredTop, viewportPadding), maxTop);

      setPopupPosition({ top, left, width });
    };

    updatePosition();
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);

    return () => {
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
    };
  }, [isOpen, visibleMonth]);

  const handleInputChange = (rawValue: string) => {
    // Keep only digits: 4 for year, 2 for month, and 2 for day.
    const digits = rawValue.replace(/\D/g, "").slice(0, 8);

    let formatted = digits.slice(0, 4);
    if (digits.length > 4) formatted += `-${digits.slice(4, 6)}`;
    if (digits.length > 6) formatted += `-${digits.slice(6, 8)}`;

    onChange(formatted);
  };

  const changeMonth = (amount: number) => {
    setVisibleMonth(
      (current) =>
        new Date(
          Date.UTC(current.getUTCFullYear(), current.getUTCMonth() + amount, 1),
        ),
    );
  };

  const selectDate = (date: Date) => {
    onChange(formatDate(date));
    setVisibleMonth(
      new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1)),
    );
    setIsOpen(false);
  };

  const year = visibleMonth.getUTCFullYear();
  const month = visibleMonth.getUTCMonth();
  const firstDay = new Date(Date.UTC(year, month, 1));
  const startingOffset = (firstDay.getUTCDay() + 6) % 7;
  const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const selectedDate = parseDate(value);
  const calendarDays = [
    ...Array.from({ length: startingOffset }, () => null),
    ...Array.from({ length: daysInMonth }, (_, index) => index + 1),
  ];

  return (
    <div ref={pickerRef} className="relative w-full">
      <div className="relative">
        <input
          id={id}
          name={id}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          maxLength={10}
          placeholder="YYYY-MM-DD"
          aria-label={label ?? id}
          aria-haspopup="dialog"
          aria-expanded={isOpen}
          required={required}
          value={value}
          onChange={(event) => handleInputChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Escape") setIsOpen(false);
          }}
          className={`w-full pr-10 ${className}`}
        />

        <button
          type="button"
          aria-label={`Open ${label ?? id} calendar`}
          aria-expanded={isOpen}
          onClick={() => {
            const currentDate =
              parseDate(value) ?? parseDate(minDate ?? "") ?? parseDate(today)!;
            setVisibleMonth(
              new Date(
                Date.UTC(
                  currentDate.getUTCFullYear(),
                  currentDate.getUTCMonth(),
                  1,
                ),
              ),
            );
            setIsOpen((open) => !open);
          }}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 transition hover:text-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
        >
          <CalendarDays aria-hidden="true" size={18} />
        </button>
      </div>

      {isOpen &&
        createPortal(
          <div
            ref={popupRef}
            role="dialog"
            aria-label={`${label ?? id} date calendar`}
            style={{
              position: "fixed",
              top: popupPosition?.top ?? 8,
              left: popupPosition?.left ?? 8,
              width: popupPosition?.width ?? 288,
              visibility: popupPosition ? "visible" : "hidden",
              zIndex: 1000,
            }}
            className="max-h-[calc(100dvh-16px)] overflow-y-auto rounded-xl border border-slate-200 bg-white p-4 text-slate-800 shadow-xl"
          >
            <div className="mb-4 flex items-center justify-between">
              <button
                type="button"
                aria-label="Previous month"
                onClick={() => changeMonth(-1)}
                className="rounded-lg p-2 hover:bg-slate-100"
              >
                <ChevronLeft size={18} />
              </button>

              <p className="text-sm font-semibold">
                {new Intl.DateTimeFormat("en", {
                  month: "long",
                  year: "numeric",
                  timeZone: "UTC",
                }).format(visibleMonth)}
              </p>

              <button
                type="button"
                aria-label="Next month"
                onClick={() => changeMonth(1)}
                className="rounded-lg p-2 hover:bg-slate-100"
              >
                <ChevronRight size={18} />
              </button>
            </div>

            <div className="mb-2 grid grid-cols-7 gap-1 text-center text-xs font-medium text-slate-500">
              {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => (
                <span key={day} className="py-1">
                  {day}
                </span>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1">
              {calendarDays.map((day, index) => {
                if (day === null) return <span key={`empty-${index}`} />;

                const date = new Date(Date.UTC(year, month, day));
                const dateValue = formatDate(date);
                const isPastDate = dateValue < today;
                const isSelected = selectedDate
                  ? dateValue === formatDate(selectedDate)
                  : false;

                return (
                  <button
                    key={dateValue}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => selectDate(date)}
                    className={`rounded-lg py-2 text-sm transition ${
                      isSelected
                        ? "bg-emerald-950 font-semibold text-white"
                        : isPastDate
                          ? "text-slate-300 hover:bg-slate-50 hover:text-slate-400"
                          : "text-slate-700 hover:bg-emerald-50"
                    }`}
                  >
                    {day}
                  </button>
                );
              })}
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}

export default DatePicker;
