import axios, { type AxiosError, type InternalAxiosRequestConfig } from "axios";
import { getToken, logout } from "./auth";
import { getApiBaseUrl } from "./config";
import { EN_TETE_ENREGISTRE, signalerDonnees } from "./horsLigne";

const api = axios.create({
  baseURL: getApiBaseUrl(),
  headers: { "Content-Type": "application/json" },
  // 60 s : l'hébergeur gratuit du backend peut mettre ~1 min à se réveiller
  timeout: 60000,
});

api.interceptors.request.use((config) => {
  // Resolve baseURL at request time (SSR vs browser).
  config.baseURL = getApiBaseUrl();
  const token = getToken();
  config.headers = config.headers ?? {};
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

let refreshPromise: Promise<string | null> | null = null;

/** Échange le refresh token contre un nouveau jeton d'accès (une seule requête à la fois). */
async function refreshAccessToken(): Promise<string | null> {
  if (typeof window === "undefined") return null;
  const refreshToken = localStorage.getItem("refresh_token");
  if (!refreshToken) return null;

  if (!refreshPromise) {
    refreshPromise = axios
      .post(`${getApiBaseUrl()}/api/auth/refresh`, { refresh_token: refreshToken }, { timeout: 60000 })
      .then(({ data }) => {
        localStorage.setItem("token", data.access_token);
        localStorage.setItem("refresh_token", data.refresh_token);
        localStorage.setItem("user", JSON.stringify(data.user));
        return data.access_token as string;
      })
      .catch((e: AxiosError) => {
        // Seul un refus du serveur met fin à la session, pas une coupure de réseau
        const statut = e.response?.status;
        if (statut && statut < 500 && statut !== 429) return null;
        throw e;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

api.interceptors.response.use(
  (res) => {
    if (res.config.method === "get") signalerDonnees(res.config.url ?? "", res.headers[EN_TETE_ENREGISTRE] ?? null);
    return res;
  },
  async (error: AxiosError) => {
    const original = error.config as (InternalAxiosRequestConfig & { _retry?: boolean }) | undefined;

    if (error.response?.status === 401 && typeof window !== "undefined") {
      if (original && !original._retry) {
        original._retry = true;
        const newToken = await refreshAccessToken();
        if (newToken) {
          original.headers = original.headers ?? {};
          original.headers.Authorization = `Bearer ${newToken}`;
          return api(original);
        }
      }
      logout();
      window.location.href = "/connexion";
    }
    return Promise.reject(error);
  }
);

export default api;
