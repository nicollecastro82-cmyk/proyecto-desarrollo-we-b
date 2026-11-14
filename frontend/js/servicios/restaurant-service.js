import { extractData } from "./http.js";

export class RestaurantService {
  constructor(client) { this.client = client; }

  async list(module, params = {}) {
    const payload = await this.client.get(module.endpoint, { params: { ...(module.listParams || {}), ...params } });
    return extractData(payload);
  }

  async create(module, values) {
    return extractData(await this.client.post(module.endpoint, { ...(module.fixedValues || {}), ...values }));
  }

  async update(module, id, values) {
    const method = (module.updateMethod || "PUT").toLowerCase();
    return extractData(await this.client[method](`${module.endpoint}/${id}`, values));
  }

  async remove(module, id, body) {
    return this.client.delete(`${module.endpoint}/${id}`, body);
  }

  async lookup(definition) {
    const payload = await this.client.get(`${definition.endpoint}${definition.params || ""}`);
    return extractData(payload);
  }

  async dashboard() {
    const settled = await Promise.allSettled([
      this.client.get("/api/categorias"), this.client.get("/productos"), this.client.get("/mesas"),
      this.client.get("/api/usuarios"), this.client.get("/api/pedidos"), this.client.get("/api/pagos"),
      this.client.get("/api/entregas"),
    ]);
    return settled.map((result) => result.status === "fulfilled" ? extractData(result.value) : null);
  }
}
