import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";

const AuthRedirectHandler = () => {
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const params = new URLSearchParams(location.search);

    if (params.get("auth") === "success") {
      navigate("/", { replace: true });
    }
  }, [location.search, navigate]);

  return null;
};

export default AuthRedirectHandler;
