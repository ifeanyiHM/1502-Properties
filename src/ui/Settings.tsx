import { useEffect, useState } from "react";
import { toast, ToastContainer } from "react-toastify";
import useAuth from "../context/useAuth";
import { getCurrentUser, updateCurrentUser } from "../services/apiAuth";
import { SpinnerMini } from "../Utilities/Spinner";

const Settings = () => {
  const [fullName, setFullName] = useState<string>("");
  const [userEmail, setUserEmail] = useState<string | undefined>("");
  const [avatar, setAvatar] = useState<File | null>(null);
  const [userType, setUserType] = useState("");

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [loadingPassword, setLoadingPassword] = useState(false);

  const { refreshUser, setRefreshUser } = useAuth();

  useEffect(() => {
    const getUser = async () => {
      try {
        const user = await getCurrentUser();

        if (user) {
          setFullName(user.user_metadata?.fullName || "User");
          setUserEmail(user.email);
          setUserType(user.user_metadata?.userType || "client");
        }
      } catch (error) {
        console.error("Unable to load account details:", error);
      }
    };

    getUser();
  }, [refreshUser]);

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setAvatar(e.target.files[0]);
    }
  };

  const handleUpdateUser = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!fullName) return;

    try {
      setLoading(true);
      await updateCurrentUser({ fullName, profilePhoto: avatar });
      toast.success("User profile updated successfully!");
      setRefreshUser(!refreshUser);
    } catch (err) {
      toast.success(
        err instanceof Error ? err.message : "Something went wrong.",
      );
    } finally {
      setLoading(false);
    }
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!newPassword) return;
    if (newPassword.length < 8)
      return toast.success("Password must be at least 8 characters");
    if (newPassword !== confirmPassword)
      return toast.success("Passwords do not match");

    try {
      setLoadingPassword(true);
      await updateCurrentUser({ password: newPassword });
      toast.success("Password updated successfully!");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err) {
      toast.success(
        err instanceof Error ? err.message : "Something went wrong.",
      );
    } finally {
      setLoadingPassword(false);
    }
  };

  return (
    <>
      {" "}
      <ToastContainer />
      <div className="settings-page">
        <h2>Update your account</h2>

        <div className="settings-container">
          <form onSubmit={handleUpdateUser} className="card">
            <h3>Update user data</h3>

            <label>Email address</label>
            <input className="email" type="email" value={userEmail} readOnly />

            <label>Full name</label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
            />

            <label>Account type</label>
            <input type="text" value={userType} readOnly />

            <label>Avatar image</label>
            <input type="file" accept="image/*" onChange={handleAvatarChange} />

            <div className="actions">
              <button type="submit" className="btn-primary" disabled={loading}>
                Update account
                {loading && (
                  <span className="loading">
                    <SpinnerMini />
                  </span>
                )}
              </button>
            </div>
          </form>
          <form onSubmit={handleUpdatePassword} className="card">
            <h3>Update password</h3>

            <label>New password (min 8 chars)</label>
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />

            <label>Confirm password</label>
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />

            <div className="actions">
              <button
                type="submit"
                className="btn-primary"
                disabled={loadingPassword}
              >
                Update account
                {loadingPassword && (
                  <span className="loading">
                    <SpinnerMini />
                  </span>
                )}
              </button>
            </div>
          </form>{" "}
        </div>
      </div>
    </>
  );
};

export default Settings;
