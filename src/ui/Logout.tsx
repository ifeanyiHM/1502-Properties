import { useState } from "react";
import { useNavigate } from "react-router-dom";
import useAuth from "../context/useAuth";
import { logout } from "../services/apiAuth";

function Logout() {
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const { refreshUser, setRefreshUser } = useAuth();

  const handleLogout = async () => {
    setLoading(true);

    try {
      await logout();
      setRefreshUser(!refreshUser);
      navigate("/login");
    } catch (error) {
      if (error instanceof Error) {
        console.error(error.message);
      } else {
        console.error("An unexpected error occurred");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <button onClick={handleLogout} disabled={loading}>
      {loading ? "Logging out" : "Logout"}
    </button>
  );
}

export default Logout;
