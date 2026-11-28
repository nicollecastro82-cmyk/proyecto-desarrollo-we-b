export class ModuleModel {
  constructor(service) {
    this.service = service;
    this.records = [];
    this.filters = {};
  }

  async load(module, filters = {}) {
    this.filters = filters;
    this.records = await this.service.list(module, filters);
    return this.records;
  }

  async lookups(module) {
    const definitions = [...(module.fields || []), ...(module.filters || [])].filter((field) => field.lookup);
    const uniqueDefinitions = [...new Map(definitions.map((field) => [field.name, field])).values()];
    const entries = await Promise.all(uniqueDefinitions.map(async (field) => {
      let records = await this.service.lookup(field.lookup);
      if (field.lookup.filterRole) records = records.filter((item) => item.tipo_usuario === field.lookup.filterRole && item.activo !== false);
      if (field.lookup.filterRoles) records = records.filter((item) => field.lookup.filterRoles.includes(item.tipo_usuario) && item.activo !== false);
      if (field.lookup.positiveTotal) records = records.filter((item) => Number(item.valor_total) > 0);
      if (field.lookup.withoutPayment) records = records.filter((item) => !item.pago);
      if (field.lookup.withoutDelivery) records = records.filter((item) => !item.entrega);
      return [field.name, records];
    }));
    return Object.fromEntries(entries);
  }
}
