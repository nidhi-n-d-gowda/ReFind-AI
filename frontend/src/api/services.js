import apiClient from "./client";

export const healthApi = {
  getBackendHealth: async () => (await apiClient.get("/health")).data,
  getAiHealth: async () => (await apiClient.get("/matches/health")).data,
};

export const deskApi = {
  getConfig: async () => (await apiClient.get("/desk")).data,
};

export const authApi = {
  register: async (payload) =>
    (await apiClient.post("/auth/register", payload)).data,
  login: async (payload) =>
    (await apiClient.post("/auth/login", payload)).data,
  getMe: async () => (await apiClient.get("/auth/me")).data,
};

export const itemsApi = {
  list: async (params = {}) =>
    (await apiClient.get("/items", { params })).data,
  getById: async (id) => (await apiClient.get(`/items/${id}`)).data,
  create: async (formData) =>
    (
      await apiClient.post("/items", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      })
    ).data,
  update: async (id, data) => {
    const isFormData = data instanceof FormData;
    return (
      await apiClient.patch(`/items/${id}`, data, {
        headers: isFormData
          ? { "Content-Type": "multipart/form-data" }
          : { "Content-Type": "application/json" },
      })
    ).data;
  },
  remove: async (id) => (await apiClient.delete(`/items/${id}`)).data,
  getClaimEligibility: async (id) =>
    (await apiClient.get(`/items/${id}/claim-eligibility`)).data,
  requestCollection: async (id, note = "") =>
    (await apiClient.post(`/items/${id}/request-collection`, { note })).data,
  confirmDeposit: async (id) =>
    (await apiClient.post(`/items/${id}/confirm-deposit`)).data,
  getPickupStatus: async (id) =>
    (await apiClient.get(`/items/${id}/pickup-status`)).data,
};

export const matchesApi = {
  getForItem: async (itemId, params = {}) =>
    (await apiClient.get(`/matches/item/${itemId}`, { params })).data,
};

export const notificationsApi = {
  list: async (params = {}) =>
    (await apiClient.get("/notifications", { params })).data,
  markRead: async (id) =>
    (await apiClient.patch(`/notifications/${id}/read`)).data,
  markAllRead: async () =>
    (await apiClient.patch("/notifications/read-all")).data,
  remove: async (id) =>
    (await apiClient.delete(`/notifications/${id}`)).data,
};

export const adminApi = {
  getStats: async () => (await apiClient.get("/admin/stats")).data,
  getUsers: async (params = {}) =>
    (await apiClient.get("/admin/users", { params })).data,
  updateUserRole: async (id, role) =>
    (await apiClient.patch(`/admin/users/${id}/role`, { role })).data,
  deleteUser: async (id) =>
    (await apiClient.delete(`/admin/users/${id}`)).data,
  resolveClaim: async (notificationId, decision, adminNote = "") =>
    (
      await apiClient.patch(`/admin/claims/${notificationId}`, {
        decision,
        adminNote,
      })
    ).data,
  sendNotification: async ({ recipientId, title, message }) =>
    (
      await apiClient.post("/admin/notifications", {
        recipientId,
        title,
        message,
      })
    ).data,
  updateDeskConfig: async (payload) =>
    (await apiClient.put("/admin/desk", payload)).data,
  getDeskItems: async (params = {}) =>
    (await apiClient.get("/admin/desk/items", { params })).data,
  confirmPhysicalReceipt: async (id) =>
    (await apiClient.patch(`/admin/desk/items/${id}/confirm-receipt`)).data,
  verifyPickupCode: async (pickupCode) =>
    (await apiClient.post("/admin/desk/verify-pickup", { pickupCode })).data,
  confirmPhysicalHandover: async (itemId, pickupCode) =>
    (
      await apiClient.post("/admin/desk/confirm-handover", {
        itemId,
        pickupCode,
      })
    ).data,
};
