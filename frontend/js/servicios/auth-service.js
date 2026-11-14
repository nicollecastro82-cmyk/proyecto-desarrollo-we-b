import { extractData } from "./http.js";

export class AuthService {
  constructor(client) { this.client = client; }

  async login(credentials) {
    const payload = await this.client.post("/api/auth/login", credentials);
    this.client.setCsrfToken(payload.csrf_token);
    return extractData(payload);
  }

  async restore() {
    const payload = await this.client.get("/api/auth/session");
    this.client.setCsrfToken(payload.csrf_token);
    return extractData(payload);
  }

  async logout() {
    const payload = await this.client.post("/api/auth/logout", {});
    this.client.setCsrfToken(null);
    return payload;
  }
}
