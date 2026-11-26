import axios from "axios";

const api = axios.create({
  baseURL: "/api",
  headers: { "Content-Type": "application/json" },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      window.location.href = "/login";
    }
    return Promise.reject(err);
  }
);

export default api;

export const authApi = {
  register: (data) => api.post("/auth/register", data),
  login: (data) => api.post("/auth/login", data),
  me: () => api.get("/auth/me"),
};


export const productsApi = {
  list: () => api.get("/products"),
  get: (id) => api.get(`/products/${id}`),
};

export const ordersApi = {
  list: () => api.get("/orders"),
  get: (id) => api.get(`/orders/${id}`),
  create: (data) => api.post("/orders", data),
  updateStatus: (id, data) => api.patch(`/orders/${id}/status`, data),
};


export const ticketsApi = {
  list: (params) => api.get("/tickets", { params }),
  get: (id) => api.get(`/tickets/${id}`),
  create: (data) => api.post("/tickets", data),
  update: (id, data) => api.patch(`/tickets/${id}`, data),
};

export const messagesApi = {
  list: (ticketId) => api.get(`/tickets/${ticketId}/messages`),
  send: (ticketId, content) => api.post(`/tickets/${ticketId}/messages`, { content }),
};

export const chatApi = {
  send: (ticketId, message) => api.post(`/chat/${ticketId}`, { message }),
};

export const refundsApi = {
  list: () => api.get("/refunds"),
  get: (id) => api.get(`/refunds/${id}`),
  review: (id, data) => api.post(`/refunds/${id}/review`, data),
};

export const escalationsApi = {
  list: () => api.get("/escalations"),
  get: (id) => api.get(`/escalations/${id}`),
  decide: (id, data) => api.post(`/escalations/${id}/decide`, data),
};
