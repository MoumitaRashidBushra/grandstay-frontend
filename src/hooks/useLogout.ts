import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import Swal from "sweetalert2";
import { notifyOtherTabs } from "../context/sessionSync";
import { logoutUser } from "../services/authService";
import { useAuth } from "./useAuth";

export function useLogout() {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  // Prevent multiple confirmation dialogs or logout requests.
  const logoutStarted = useRef(false);

  const handleLogout = async () => {
    if (logoutStarted.current) {
      return;
    }

    logoutStarted.current = true;

    try {
      // Ask the user to confirm before ending the session.
      const result = await Swal.fire({
        title: "Logout from GrandStay?",
        text: "Are you sure you want to logout from your account?",
        icon: "question",
        showCancelButton: true,
        confirmButtonText: "Yes, logout",
        cancelButtonText: "Stay logged in",
        confirmButtonColor: "#047857",
        cancelButtonColor: "#64748b",
        reverseButtons: true,
        focusCancel: true,
        allowOutsideClick: true,
        allowEscapeKey: true,
      });

      // Keep the current session if the user cancels the dialog.
      if (!result.isConfirmed) {
        return;
      }

      setIsLoggingOut(true);

      try {
        // Ask the backend to revoke the current session.
        await logoutUser();
      } catch (error) {
        // Local logout must still happen if the backend request fails.
        console.error("Logout API failed:", error);
      } finally {
        // Notify other tabs that this session has ended.
        notifyOtherTabs();

        // Clear the frontend authentication state.
        logout();

        // Redirect the user to the login page.
        navigate("/login", { replace: true });
      }
    } finally {
      setIsLoggingOut(false);
      logoutStarted.current = false;
    }
  };

  return { handleLogout, isLoggingOut };
}
