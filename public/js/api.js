const API = {
  async request(method, endpoint, data = null) {
    const options = { method, headers: { "Content-Type": "application/json" }, credentials: "include" };
    if (data) options.body = JSON.stringify(data);
    try {
      const res = await fetch(`/api${endpoint}`, options);
      if (res.status === 401) { window.location.href = "/login.html"; return { success: false }; }
      return await res.json();
    } catch (err) { return { success: false, error: err.message }; }
  },
  get(e) { return this.request("GET", e); },
  post(e, d) { return this.request("POST", e, d); },
  put(e, d) { return this.request("PUT", e, d); },
  delete(e) { return this.request("DELETE", e); }
};
window.API = API;