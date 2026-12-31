import { fireEvent, render, screen } from "@testing-library/react";
import { ErrorModalProvider } from "../../context/ErrorModalContext";
import { useErrorModal } from "../../context/ErrorModalContextStore";

function Trigger() {
  const { showError } = useErrorModal();
  return (
    <button
      onClick={() =>
        showError({ title: "Payment declined", message: "Try another card." })
      }
    >
      Show error
    </button>
  );
}

describe("ErrorModalProvider", () => {
  it("shows an accessible error dialog and closes it", () => {
    render(
      <ErrorModalProvider>
        <Trigger />
      </ErrorModalProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Show error" }));
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();
    expect(screen.getByText("Try another card.")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Got it" }));
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  });
});
