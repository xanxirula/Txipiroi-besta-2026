import axios from "axios";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
export const API = `${BACKEND_URL}/api`;

const TOKEN_KEY = "jaietako_admin_token_v1";

export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (token) => localStorage.setItem(TOKEN_KEY, token);
export const clearToken = () => localStorage.removeItem(TOKEN_KEY);

export const api = axios.create({
  baseURL: API,
  headers: { "Content-Type": "application/json" },
});

api.interceptors.request.use((config) => {
  const token = getToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Auth
export const adminLogin = (email, password) =>
  api.post("/auth/login", { email, password }).then((r) => r.data);

export const adminMe = () => api.get("/auth/me").then((r) => r.data);

// Festivities
export const fetchFestivities = () =>
  api.get("/festivities").then((r) => r.data);

export const createFestivity = (payload) =>
  api.post("/festivities", payload).then((r) => r.data);

export const updateFestivity = (id, payload) =>
  api.patch(`/festivities/${id}`, payload).then((r) => r.data);

export const deleteFestivity = (id) =>
  api.delete(`/festivities/${id}`).then((r) => r.data);

// Slots
export const createSlot = (payload) =>
  api.post("/slots", payload).then((r) => r.data);

export const updateSlot = (id, payload) =>
  api.patch(`/slots/${id}`, payload).then((r) => r.data);

export const deleteSlot = (id) =>
  api.delete(`/slots/${id}`).then((r) => r.data);

// Registrations
export const createRegistration = (payload) =>
  api.post("/registrations", payload).then((r) => r.data);

export const fetchRegistrations = (params = {}) =>
  api.get("/registrations", { params }).then((r) => r.data);

export const deleteRegistration = (id) =>
  api.delete(`/registrations/${id}`).then((r) => r.data);

export const recomputeCounters = () =>
  api.post("/admin/recompute-counters").then((r) => r.data);
