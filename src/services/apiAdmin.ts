import type { propertySummaryProps } from "../Data/propertyData";
const API_BASE = "/api";

interface ApiErrorResponse {
  error?: string;
}

interface CsrfResponse {
  csrf_token?: string | null;
}

export interface AdminUser {
  id: string;
  userCode: string | null;
  userType?: string;
  email?: string;
}

async function apiRequest<T>(
  endpoint: string,
  options: RequestInit = {},
): Promise<T> {
  const headers = new Headers(options.headers);

  if (options.body && !(options.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers,
    credentials: "include",
  });

  const result = await response.json().catch(() => ({}));

  if (!response.ok) {
    const error = result as ApiErrorResponse;
    throw new Error(error.error || "The request could not be completed.");
  }

  return result as T;
}

async function getCsrfToken(): Promise<string> {
  const response = await apiRequest<CsrfResponse>("/auth/me");
  const token = response.csrf_token;

  if (!token) {
    throw new Error("Your session has expired. Please log in again.");
  }

  return token;
}

async function adminWrite(
  endpoint: string,
  method: "POST" | "DELETE",
): Promise<void> {
  const csrfToken = await getCsrfToken();

  await apiRequest(endpoint, {
    method,
    headers: {
      "X-CSRF-Token": csrfToken,
    },
  });
}

export async function getPendingProperties(): Promise<propertySummaryProps[]> {
  return apiRequest<propertySummaryProps[]>("/admin/pending-properties");
}

export async function approveProperty(propertyId: string) {
  await adminWrite(`/admin/properties/${propertyId}/approve`, "POST");
}

export async function rejectProperty(propertyId: string) {
  await adminWrite(`/admin/properties/${propertyId}/reject`, "POST");
}

export async function deleteProperty(propertyId: string) {
  await adminWrite(`/admin/properties/${propertyId}`, "DELETE");
}

export async function fetchAllUsers(): Promise<AdminUser[]> {
  try {
    return await apiRequest<AdminUser[]>("/admin/users");
  } catch (error) {
    console.error("Error fetching users:", error);
    return [];
  }
}

export async function deleteBlog(blogId: string) {
  await adminWrite(`/blogs/${blogId}`, "DELETE");
}
