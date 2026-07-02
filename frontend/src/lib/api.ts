import axios, { isAxiosError } from "axios";
import { clearAuthSessionFlag } from "./authSession";
import { runUnauthorizedHandler } from "./unauthorizedHandler";

/**
 * Dev: để trống → gọi cùng origin (Vite), request `/api/*` được proxy tới backend → tránh CORS + Network Error khi quên bật CORS đúng origin.
 * Production: set `VITE_API_BASE_URL` (vd. https://api.example.com) hoặc để trống nếu reverse-proxy phục vụ `/api` cùng host.
 */
function resolveBaseURL(): string {
  const fromEnv = import.meta.env.VITE_API_BASE_URL;
  if (fromEnv != null && fromEnv !== "") {
    return fromEnv;
  }
  if (import.meta.env.DEV) {
    return "";
  }
  return "http://localhost:3000";
}

export const api = axios.create({
  baseURL: resolveBaseURL(),
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
  },
});

let isRefreshing = false;
let failedQueue: any[] = [];

const processQueue = (error: any, token: string | null = null) => {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve(token);
    }
  });
  failedQueue = [];
};

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    if (isAxiosError(error) && error.response?.status === 401 && !originalRequest._retry) {
      // If the request is for the refresh token API itself, don't retry to avoid infinite loop
      if (originalRequest.url?.includes("/auth/refresh")) {
        clearAuthSessionFlag();
        runUnauthorizedHandler();
        return Promise.reject(error);
      }

      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        })
          .then(() => {
            return api(originalRequest);
          })
          .catch((err) => {
            return Promise.reject(err);
          });
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        const baseUrl = resolveBaseURL();
        await axios.post(`${baseUrl}/api/v1/auth/refresh`, {}, { withCredentials: true });
        
        isRefreshing = false;
        processQueue(null);
        
        return api(originalRequest);
      } catch (refreshError) {
        isRefreshing = false;
        processQueue(refreshError);
        
        clearAuthSessionFlag();
        runUnauthorizedHandler();
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  }
);
