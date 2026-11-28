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

  async health() {
    return this.client.get("/api/salud");
  }

  async dashboard(role) {
    const plans = {
      ADMINISTRADOR: {
        categories: ["/api/categorias", { params: { incluir_inactivas: true } }],
        products: ["/productos", { params: { incluir_inactivos: true } }],
        tables: ["/mesas"], users: ["/api/usuarios"], orders: ["/api/pedidos"],
        payments: ["/api/pagos"], deliveries: ["/api/entregas"],
      },
      MESERO: { tables: ["/mesas"], orders: ["/api/pedidos", { params: { tipo: "SALON" } }] },
      COCINA: { orders: ["/api/cocina/pedidos"] },
      DOMICILIARIO: { deliveries: ["/api/entregas"] },
      CLIENTE: { products: ["/productos"], orders: ["/api/pedidos"] },
    };
    const entries = Object.entries(plans[role] || {});
    const results = await Promise.all(entries.map(async ([key, [path, options = {}]]) => {
      try {
        return [key, extractData(await this.client.get(path, options)), null];
      } catch (error) {
        return [key, [], error];
      }
    }));
    const data = {};
    const errors = [];
    results.forEach(([key, value, error]) => {
      data[key] = value;
      if (error) errors.push({ key, error });
    });
    return { role, data, errors };
  }
}
