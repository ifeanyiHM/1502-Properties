import { BlogProps } from "../Data/BlogData";

const API_BASE = "/api";

interface ApiResponse {
  error?: string;
  csrf_token?: string | null;
  [key: string]: unknown;
}

async function apiRequest<T extends ApiResponse>(
  endpoint: string,
  options: RequestInit = {},
): Promise<T> {
  const headers = new Headers(options.headers);

  if (!(options.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers,
    credentials: "include",
  });

  const result = (await response.json()) as T;

  if (!response.ok) {
    throw new Error(result.error || "The request could not be completed.");
  }

  return result;
}

async function getCsrfToken(): Promise<string> {
  const response = await apiRequest<ApiResponse>("/auth/me");
  const token = response.csrf_token;

  if (!token) {
    throw new Error("Your session has expired. Please log in again.");
  }

  return token;
}

export async function getBlogs(): Promise<BlogProps[]> {
  const response = await fetch(`${API_BASE}/blogs`, {
    credentials: "include",
  });

  if (!response.ok) {
    throw new Error("Blogs could not be loaded");
  }

  return (await response.json()) as BlogProps[];
}

export async function uploadBlogImages(
  files: FileList | File[],
): Promise<string[]> {
  const csrfToken = await getCsrfToken();
  const formData = new FormData();

  Array.from(files).forEach((file) => {
    formData.append("files", file);
  });

  const response = await apiRequest<{ urls: string[] }>(
    "/uploads/blog-images",
    {
      method: "POST",
      headers: {
        "X-CSRF-Token": csrfToken,
      },
      body: formData,
    },
  );

  return response.urls;
}

export async function createBlog(
  payload: Pick<BlogProps, "title" | "content" | "images">,
): Promise<void> {
  const csrfToken = await getCsrfToken();

  await apiRequest("/blogs", {
    method: "POST",
    headers: {
      "X-CSRF-Token": csrfToken,
    },
    body: JSON.stringify(payload),
  });
}

export async function updateBlog(
  id: BlogProps["id"],
  payload: Pick<BlogProps, "title" | "content" | "images">,
): Promise<void> {
  const csrfToken = await getCsrfToken();

  await apiRequest("/blogs", {
    method: "PATCH",
    headers: {
      "X-CSRF-Token": csrfToken,
    },
    body: JSON.stringify({ id, ...payload }),
  });
}
