import { API_BASE_URL } from "../config.js";

export class ApiError extends Error {
  constructor(message, status, code, details = null) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export class ApiClient {
  constructor(baseUrl = API_BASE_URL) {
    this.baseUrl = baseUrl;
    this.csrfToken = null;
  }

  setCsrfToken(token) { this.csrfToken = token || null; }

  async request(path, { method = "GET", body, params, signal } = {}) {
    const url = new URL(`${this.baseUrl}${path}`, window.location.origin);
    for (const [key, value] of Object.entries(params || {})) {
      if (value !== "" && value !== undefined && value !== null) url.searchParams.set(key, value);
    }
    const headers = { Accept: "application/json" };
    if (body !== undefined) headers["Content-Type"] = "application/json";
    if (!(["GET", "HEAD", "OPTIONS"].includes(method)) && this.csrfToken) {
      headers["X-CSRF-Token"] = this.csrfToken;
    }
    let response;
    try {
      response = await fetch(url, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        credentials: "same-origin",
        signal,
      });
    } catch (error) {
      throw new ApiError("No fue posible conectar con Flask. Comprueba que el servidor esté en ejecución.", 0, "NETWORK_ERROR", error);
    }
    const contentType = response.headers.get("content-type") || "";
    const payload = contentType.includes("application/json") ? await response.json() : null;
    if (!response.ok) {
      const apiError = payload?.error;
      throw new ApiError(apiError?.mensaje || `La API respondió con HTTP ${response.status}.`, response.status, apiError?.codigo || "HTTP_ERROR", apiError?.detalles);
    }
    return payload;
  }

  get(path, options = {}) { return this.request(path, { ...options, method: "GET" }); }
  post(path, body, options = {}) { return this.request(path, { ...options, method: "POST", body }); }
  put(path, body, options = {}) { return this.request(path, { ...options, method: "PUT", body }); }
  patch(path, body, options = {}) { return this.request(path, { ...options, method: "PATCH", body }); }
  delete(path, body, options = {}) { return this.request(path, { ...options, method: "DELETE", body }); }
}

export function extractData(payload) {
  if (Array.isArray(payload)) return payload;
  return payload?.datos ?? payload ?? [];
}
