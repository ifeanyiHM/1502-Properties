import { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { getCurrentUser } from "../services/apiAuth";
import { Spinner } from "../Utilities/Spinner";

interface Props {
  children: React.ReactNode;
}

const AdminRoute = ({ children }: Props) => {
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    const checkAdmin = async () => {
      try {
        const user = await getCurrentUser();

        setIsAdmin(user?.app_metadata?.userType === "admin");
      } catch (error) {
        console.error("Failed to verify admin access:", error);
        setIsAdmin(false);
      } finally {
        setLoading(false);
      }
    };

    checkAdmin();
  }, []);

  if (loading) return <Spinner />;

  if (!isAdmin) return <Navigate to="/" replace />;

  return <>{children}</>;
};

export default AdminRoute;
