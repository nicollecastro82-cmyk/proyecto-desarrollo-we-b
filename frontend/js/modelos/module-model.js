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
    const definitions = module.fields?.filter((field) => field.lookup) || [];
    const entries = await Promise.all(definitions.map(async (field) => [field.name, await this.service.lookup(field.lookup)]));
    return Object.fromEntries(entries);
  }
}
