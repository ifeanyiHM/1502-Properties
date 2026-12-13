interface LoginProps {
  email: string;
  password: string;
}

interface SignupProps {
  fullName: string;
  email: string;
  password: string;
  phone: string;
  userType: string;
  profilePhoto: string;
  userCode: string;
}

export interface UpdateUserProps {
  password?: string;
  fullName?: string;
  profilePhoto?: File | null;
  userType?: "agent" | "client" | "admin";
}

export interface ApiUser {
  id: string;
  email: string;
  user_metadata: {
    fullName: string;
    phone: string | null;
    userType: string;
    userCode: string;
    avatar: string | null;
  };
  app_metadata: {
    userType: string;
  };
}

interface ApiResponse {
  message?: string;
  error?: string;
  user?: ApiUser | null;
  csrf_token?: string | null;
  verification_email_sent?: boolean;
  urls?: string[];
  url?: string | null;
}

const API_BASE = "/api";

let csrfToken: string | null = null;

async function apiRequest<T extends ApiResponse>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const headers = new Headers(options.headers);

  if (
    options.body &&
    !(options.body instanceof FormData) &&
    !headers.has("Content-Type")
  ) {
    headers.set("Content-Type", "application/json");
  }

  if (csrfToken && !headers.has("X-CSRF-Token")) {
    headers.set("X-CSRF-Token", csrfToken);
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
    credentials: "include",
  });

  const data = (await response.json().catch(() => ({}))) as T;

  if (!response.ok) {
    throw new Error(data.error || data.message || "Something went wrong.");
  }

  if (data.csrf_token) {
    csrfToken = data.csrf_token;
  }

  return data;
}

export async function signup({
  fullName,
  email,
  phone,
  userType,
  password,
}: SignupProps) {
  const data = await apiRequest<ApiResponse>("/auth/signup", {
    method: "POST",
    body: JSON.stringify({
      fullName,
      email,
      phone,
      userType,
      password,
    }),
  });

  return {
    data: {
      ...data,
      session: null,
    },
    error: null,
  };
}

export async function handleGoogleLogin() {
  window.location.assign(`${API_BASE}/auth/google/start`);
}

export async function login({ email, password }: LoginProps) {
  const data = await apiRequest<ApiResponse>("/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });

  return data.user;
}

export async function updatePassword({ email }: { email: string }) {
  return apiRequest<ApiResponse>("/auth/forgot-password", {
    method: "POST",
    body: JSON.stringify({ email }),
  });
}

export async function getCurrentUser(): Promise<ApiUser | null> {
  const data = await apiRequest<ApiResponse>("/auth/me", {
    method: "GET",
  });

  return data.user ?? null;
}

export async function logout() {
  await apiRequest<ApiResponse>("/auth/logout", {
    method: "POST",
  });

  csrfToken = null;
}

export async function updateCurrentUser({
  password,
  fullName,
  profilePhoto,
}: UpdateUserProps) {
  const updates: {
    password?: string;
    fullName?: string;
  } = {};

  if (password) updates.password = password;
  if (fullName) updates.fullName = fullName;

  if (Object.keys(updates).length > 0) {
    await apiRequest<ApiResponse>("/auth/profile", {
      method: "PATCH",
      body: JSON.stringify(updates),
    });
  }

  if (profilePhoto) {
    const formData = new FormData();
    formData.append("files", profilePhoto);

    await apiRequest<ApiResponse>("/uploads/profilephotos", {
      method: "POST",
      body: formData,
    });
  }

  return getCurrentUser();
}
