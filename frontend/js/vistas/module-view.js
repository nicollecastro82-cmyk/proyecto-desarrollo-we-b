import { clear, element, formValues, valueAt } from "../utilidades/dom.js";
import { formatValue, statusTone } from "../utilidades/formatters.js";

export class ModuleView {
  constructor(shell) {
    this.shell = shell;
    this.form = document.querySelector("#module-form");
    this.results = document.querySelector("#module-results");
    this.toolbar = document.querySelector("#module-toolbar");
    this.formPanel = document.querySelector("#module-form-panel");
    this.callbacks = {};
    document.querySelector("#module-refresh").addEventListener("click", () => this.callbacks.refresh?.());
    document.querySelector("#form-reset").addEventListener("click", () => this.callbacks.reset?.());
    this.form.addEventListener("submit", (event) => {
      event.preventDefault();
      if (this.form.reportValidity()) this.callbacks.submit?.(formValues(this.form, this.currentFields));
    });
    this.results.addEventListener("click", (event) => {
      const button = event.target.closest("[data-action]");
      if (button) this.callbacks.action?.(button.dataset.action, Number(button.dataset.id));
    });
    this.toolbar.addEventListener("submit", (event) => {
      event.preventDefault();
      this.callbacks.filter?.(Object.fromEntries(new FormData(event.target).entries()));
    });
  }

  on(name, callback) { this.callbacks[name] = callback; }

  renderModule(module, { lookups = {}, writable = true, editing = false, values = {} } = {}) {
    this.module = module;
    document.querySelector("#module-kicker").textContent = `Funcionalidad ${module.number}`;
    document.querySelector("#module-title").textContent = module.name;
    document.querySelector("#module-description").textContent = module.description;
    document.querySelector("#list-title").textContent = module.kind === "history" ? "Línea de tiempo" : "Registros";
    this.renderToolbar(module);
    this.renderForm(module, lookups, writable, editing, values);
  }

  renderToolbar(module) {
    clear(this.toolbar);
    const filters = module.filters || [];
    if (!filters.length) { this.toolbar.hidden = true; return; }
    this.toolbar.hidden = false;
    const form = element("form", { className: "toolbar__form", attributes: { "aria-label": "Filtros" } });
    for (const filter of filters) form.append(this.createField(filter, {}, undefined));
    form.append(element("button", { className: "button button--secondary", type: "submit", text: "Aplicar filtros" }));
    const reset = element("button", { className: "button button--ghost", type: "button", text: "Quitar filtros" });
    reset.addEventListener("click", () => { form.reset(); this.callbacks.filter?.({}); });
    form.append(reset);
    this.toolbar.append(form);
  }

  renderForm(module, lookups, writable, editing, values) {
    clear(this.form);
    this.currentFields = (module.fields || []).filter((field) => !(editing && field.createOnly));
    const formNeeded = !["kitchen", "auth"].includes(module.kind);
    this.formPanel.hidden = !formNeeded;
    if (!formNeeded) return;
    document.querySelector("#form-title").textContent = editing ? "Actualizar registro" : this.formTitle(module.kind);
    for (const field of this.currentFields) this.form.append(this.createField(field, lookups, values[field.name], editing));
    if (writable || ["history", "state"].includes(module.kind)) {
      const label = module.kind === "history" ? "Consultar historial" : module.kind === "state" ? "Cambiar estado" : editing ? "Guardar cambios" : "Registrar";
      this.form.append(element("div", { className: "form__actions" }, [
        element("button", { className: "button button--gold", type: "submit", text: label }),
      ]));
    } else {
      this.form.append(this.shell.emptyState("Modo de consulta", "Tu rol puede consultar esta función, pero no modificarla."));
    }
  }

  formTitle(kind) {
    return ({ details: "Agregar producto", state: "Nueva transición", history: "Buscar pedido", orders: "Registrar pedido" })[kind] || "Registrar";
  }

  createField(field, lookups, value, editing = false) {
    if (field.type === "checkbox") {
      const input = element("input", { type: "checkbox", name: field.name, checked: value ?? field.default ?? false });
      return element("label", { className: "field field--checkbox" }, [input, element("span", { text: field.label })]);
    }
    const attributes = {};
    if (field.required || (!editing && field.requiredOnCreate)) attributes.required = "";
    if (field.maxLength) attributes.maxlength = field.maxLength;
    if (field.minLength) attributes.minlength = field.minLength;
    if (field.min !== undefined) attributes.min = field.min;
    if (field.step) attributes.step = field.step;
    let input;
    const choices = field.lookup ? (lookups[field.name] || []).map((item) => ({ value: item[field.lookup.value], label: item[field.lookup.label] })) : (field.choices || []).map((choice) => ({ value: choice, label: choice || "Todos" }));
    if (field.type === "select") {
      input = element("select", { name: field.name, attributes });
      if (!field.required) input.append(element("option", { value: "", text: "Selecciona…" }));
      choices.forEach((choice) => input.append(element("option", { value: choice.value, text: choice.label })));
      if (value !== undefined && value !== null) input.value = String(value);
    } else if (field.type === "textarea") {
      input = element("textarea", { name: field.name, value: value ?? "", attributes });
    } else {
      input = element("input", { type: field.type === "search" ? "search" : field.type, name: field.name, value: value ?? "", attributes });
    }
    return element("label", { className: `field${field.wide ? " field--wide" : ""}` }, [element("span", { text: field.label }), input]);
  }

  setLoading() {
    clear(this.results);
    this.results.append(element("div", { className: "loading-state", text: "Consultando PostgreSQL…" }));
  }

  renderRecords(module, records, writable = true) {
    clear(this.results);
    document.querySelector("#record-count").textContent = `${records.length} registro${records.length === 1 ? "" : "s"}`;
    if (!records.length) { this.results.append(this.shell.emptyState("Sin registros", "No existen datos para los filtros seleccionados.")); return; }
    if (module.display === "cards") this.renderCards(module, records, writable); else this.renderTable(module, records, writable);
  }

  renderTable(module, records, writable) {
    const table = element("table", { className: "data-table" });
    const head = element("tr");
    module.columns.forEach((column) => head.append(element("th", { text: column.label, attributes: { scope: "col" } })));
    head.append(element("th", { text: "Acciones", attributes: { scope: "col" } }));
    table.append(element("thead", {}, head));
    const body = element("tbody");
    records.forEach((record) => {
      const row = element("tr");
      module.columns.forEach((column) => row.append(this.valueCell(valueAt(record, column.key), column)));
      row.append(element("td", {}, this.actionButtons(module, record, writable)));
      body.append(row);
    });
    table.append(body);
    this.results.append(element("div", { className: "table-scroll" }, table));
  }

  renderCards(module, records, writable) {
    const grid = element("div", { className: "cards-grid" });
    records.forEach((record) => {
      const titleColumn = module.columns[1] || module.columns[0];
      const card = element("article", { className: "data-card" });
      card.append(element("div", { className: "data-card__head" }, [
        element("h3", { text: formatValue(valueAt(record, titleColumn.key), titleColumn.format) }),
        this.statusBadge(record.estado ?? (record.disponible ? "DISPONIBLE" : "NO DISPONIBLE")),
      ]));
      const list = element("dl");
      module.columns.filter((column) => column !== titleColumn).forEach((column) => {
        list.append(element("dt", { text: column.label }), element("dd", { text: formatValue(valueAt(record, column.key), column.format) }));
      });
      card.append(list, element("div", { className: "table-actions" }, this.actionButtons(module, record, writable)));
      grid.append(card);
    });
    this.results.append(grid);
  }

  valueCell(value, column) {
    const td = element("td");
    if (column.format === "status" || column.format === "boolean") {
      const text = column.format === "boolean" ? (value ? "ACTIVO" : "INACTIVO") : value;
      td.append(this.statusBadge(text));
    } else td.textContent = formatValue(value, column.format);
    return td;
  }

  statusBadge(value) { return element("span", { className: `badge badge--${statusTone(value)}`, text: value ?? "—" }); }

  actionButtons(module, record, writable) {
    const id = record[module.idKey];
    const buttons = [];
    for (const action of module.actions || []) {
      if (!writable && !["view-details", "delivery-state"].includes(action)) continue;
      const labels = {
        edit: "Editar", delete: "Eliminar", "toggle-active": record.activo ? "Desactivar" : "Activar",
        "toggle-availability": record.disponible ? "Ocultar" : "Disponible", "table-state": "Cambiar estado",
        "payment-state": "Confirmar", "delivery-state": "Avanzar", "view-details": "Detalle", "cancel-order": "Cancelar",
      };
      const danger = ["delete", "cancel-order"].includes(action);
      buttons.push(element("button", { className: `button button--small ${danger ? "button--danger" : "button--ghost"}`, type: "button", text: labels[action], dataset: { action, id } }));
    }
    return buttons;
  }

  renderKitchen(orders) {
    clear(this.results);
    document.querySelector("#record-count").textContent = `${orders.length} pedidos`;
    if (!orders.length) { this.results.append(this.shell.emptyState("Cocina al día", "No hay pedidos en este estado.")); return; }
    const grid = element("div", { className: "cards-grid" });
    orders.forEach((order) => {
      const card = element("article", { className: "data-card" }, [
        element("div", { className: "data-card__head" }, [element("h3", { text: `Pedido #${order.id_pedido}` }), this.statusBadge(order.estado)]),
        element("p", { text: `${order.tipo} · ${formatValue(order.valor_total, "currency")}` }),
      ]);
      const list = element("div", { className: "compact-list" });
      (order.detalles || []).forEach((detail) => list.append(element("div", { className: "compact-list__item" }, [
        element("strong", { text: `${detail.cantidad} × ${detail.producto}` }), element("span", { text: detail.comentarios || "Sin comentarios" }),
      ])));
      card.append(list);
      grid.append(card);
    });
    this.results.append(grid);
  }

  renderHistory(order, history) {
    clear(this.results);
    document.querySelector("#record-count").textContent = `${history.length} cambios`;
    const summary = element("div", { className: "data-card" }, [
      element("div", { className: "data-card__head" }, [element("h3", { text: `Pedido #${order.id_pedido}` }), this.statusBadge(order.estado)]),
      element("p", { text: `${order.tipo} · ${formatValue(order.valor_total, "currency")} · Creado ${formatValue(order.fecha_creacion, "datetime")}` }),
    ]);
    const timeline = element("div", { className: "timeline" });
    history.forEach((item) => timeline.append(element("article", { className: "timeline__item" }, [
      element("time", { text: formatValue(item.fecha, "datetime") }),
      element("h3", { text: item.estado }),
      element("p", { text: item.observacion || "Cambio de estado" }),
      element("span", { className: "badge", text: item.usuario_cambio || "Sistema" }),
    ])));
    this.results.append(summary, timeline);
  }

  renderAuth(user) {
    clear(this.results);
    this.results.append(element("div", { className: "cards-grid" }, [element("article", { className: "data-card" }, [
      element("div", { className: "data-card__head" }, [element("h3", { text: "Sesión protegida" }), this.statusBadge("ACTIVO")]),
      element("p", { text: "Flask mantiene la identidad en una cookie HttpOnly; las operaciones de escritura usan protección CSRF." }),
      element("dl", {}, [
        element("dt", { text: "Usuario" }), element("dd", { text: user.usuario_login }),
        element("dt", { text: "Nombre" }), element("dd", { text: user.nombre }),
        element("dt", { text: "Rol" }), element("dd", { text: user.tipo_usuario }),
      ]),
    ])]));
    document.querySelector("#record-count").textContent = "Sesión activa";
  }
}
