import type { propertySummaryProps } from "../Data/propertyData";

const API_BASE = "/api";

interface ApiError {
  error?: string;
  message?: string;
}

interface UploadResponse {
  urls: string[];
  url: string | null;
}

interface AuthResponse {
  csrf_token: string | null;
}

let csrfToken: string | null = null;

async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const method = (options.method ?? "GET").toUpperCase();
  const headers = new Headers(options.headers);
  const isFormData = options.body instanceof FormData;

  if (!isFormData && options.body !== undefined) {
    headers.set("Content-Type", "application/json");
  }

  if (!["GET", "HEAD", "OPTIONS"].includes(method)) {
    if (!csrfToken) {
      const authResponse = await fetch(`${API_BASE}/auth/me`, {
        credentials: "include",
      });

      const authData = (await authResponse.json()) as AuthResponse;
      csrfToken = authData.csrf_token;

      if (!csrfToken) {
        throw new Error("Your session has expired. Please log in again.");
      }
    }

    headers.set("X-CSRF-Token", csrfToken);
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    method,
    headers,
    credentials: "include",
  });

  const result = (await response.json()) as T & ApiError;

  if (!response.ok) {
    if (response.status === 401) {
      csrfToken = null;
    }

    throw new Error(
      result.error || result.message || "The request could not be completed.",
    );
  }

  return result;
}

export async function getProperties(): Promise<propertySummaryProps[]> {
  return apiRequest<propertySummaryProps[]>("/properties");
}

export async function addProperties(
  newProperty: propertySummaryProps,
  id?: string,
): Promise<propertySummaryProps> {
  if (!id) {
    return apiRequest<propertySummaryProps>("/properties/pending", {
      method: "POST",
      body: JSON.stringify(newProperty),
    });
  }

  return apiRequest<propertySummaryProps>(
    `/properties/pending/${encodeURIComponent(id)}`,
    {
      method: "PATCH",
      body: JSON.stringify(newProperty),
    },
  );
}

export const uploadFilesToStorage = async (
  files: FileList,
): Promise<string[]> => {
  if (!files || files.length === 0) return [];

  const formData = new FormData();

  Array.from(files).forEach((file) => {
    formData.append("files", file);
  });

  const result = await apiRequest<UploadResponse>("/uploads/properties", {
    method: "POST",
    body: formData,
  });

  return result.urls ?? [];
};

export async function deleteProperties(id: number): Promise<void> {
  await apiRequest<{ message: string }>(
    `/properties/${encodeURIComponent(String(id))}`,
    {
      method: "DELETE",
    },
  );
}
