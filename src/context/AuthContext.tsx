import { createContext, ReactNode, useEffect, useState } from "react";
import { AuthContextProps, defaultAuthProps } from "../Data/AuthProps";
import { getCurrentUser } from "../services/apiAuth";

interface AuthProviderProps {
  children: ReactNode;
}

const AuthContext = createContext<AuthContextProps>(defaultAuthProps);

function AuthProvider({ children }: AuthProviderProps) {
  const [refreshUser, setRefreshUser] = useState<boolean>(false);
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  useEffect(() => {
    let isActive = true;

    const checkUser = async () => {
      try {
        const user = await getCurrentUser();

        if (isActive) {
          setIsAuthenticated(Boolean(user));
        }
      } catch (error) {
        console.error("Unable to verify authentication:", error);

        if (isActive) {
          setIsAuthenticated(false);
        }
      }
    };

    checkUser();

    return () => {
      isActive = false;
    };
  }, [refreshUser]);

  return (
    <AuthContext.Provider
      value={{
        refreshUser,
        setRefreshUser,
        isAuthenticated,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export { AuthContext, AuthProvider };
