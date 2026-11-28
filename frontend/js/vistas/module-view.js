import { clear, element, formValues, valueAt } from "../utilidades/dom.js";
import { formatValue, statusTone } from "../utilidades/formatters.js";

export function kitchenPrimaryAction(order, role) {
  if (!["COCINA", "ADMINISTRADOR"].includes(role)) return null;
  if (order.estado === "PENDIENTE") return "kitchen-start";
  if (order.estado === "EN_PREPARACION") return "kitchen-ready";
  if (order.estado === "LISTO" && order.tipo === "SALON" && role === "ADMINISTRADOR") return "deliver-table";
  return null;
}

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
    document.querySelector(".module-layout")?.classList.remove("module-layout--single");
    document.querySelector("#generic-module-content").hidden = false;
    document.querySelector("#workflow-content").hidden = true;
    document.querySelector("#module-refresh").hidden = false;
    document.querySelector("#module-kicker").textContent = `Funcionalidad ${module.number}`;
    document.querySelector("#module-title").textContent = module.name;
    document.querySelector("#module-description").textContent = module.description;
    document.querySelector("#list-title").textContent = module.kind === "history" ? "Línea de tiempo" : "Registros";
    this.renderToolbar(module, lookups);
    this.renderForm(module, lookups, writable, editing, values);
  }

  renderToolbar(module, lookups = {}) {
    clear(this.toolbar);
    const filters = module.filters || [];
    if (!filters.length) { this.toolbar.hidden = true; return; }
    this.toolbar.hidden = false;
    const form = element("form", { className: "toolbar__form", attributes: { "aria-label": "Filtros" } });
    for (const filter of filters) form.append(this.createField(filter, lookups, undefined));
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
    if (!editing && module.id === "entregas" && !(lookups.id_pedido || []).length) {
      this.form.append(this.shell.emptyState(
        "Entregas creadas desde los pedidos",
        "Cada pedido a domicilio genera su entrega. Usa Editar en una tarjeta para asignar el domiciliario o actualizar los datos autorizados.",
      ));
      return;
    }
    if (!editing && module.id === "pagos" && !(lookups.id_pedido || []).length) {
      this.form.append(this.shell.emptyState(
        "Sin pedidos pendientes de pago",
        "Solo se muestran pedidos con total positivo que todavía no tienen un pago registrado.",
      ));
      return;
    }
    for (const field of this.currentFields) this.form.append(this.createField(field, lookups, values[field.name], editing));
    if (module.id === "pagos" && !editing) {
      const orderSelect = this.form.elements.namedItem("id_pedido");
      const amountInput = this.form.elements.namedItem("valor");
      orderSelect?.addEventListener("change", () => {
        const order = (lookups.id_pedido || []).find((item) => Number(item.id_pedido) === Number(orderSelect.value));
        if (order && amountInput) amountInput.value = order.valor_total;
      });
    }
    if (module.kind === "details") {
      this.form.elements.namedItem("id_pedido")?.addEventListener("change", () => this.callbacks.refresh?.());
    }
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

  setOperationalMode() {
    this.formPanel.hidden = true;
    document.querySelector(".module-layout")?.classList.add("module-layout--single");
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
    const choices = field.lookup
      ? (lookups[field.name] || []).map((item) => ({ value: item[field.lookup.value], label: this.lookupLabel(field, item) }))
      : (field.choices || []).map((choice) => ({ value: choice, label: choice || "Todos" }));
    if (field.type === "select") {
      input = element("select", { name: field.name, attributes });
      const placeholder = element("option", { value: "", text: "Selecciona una opción…" });
      if (field.required || field.requiredOnCreate) placeholder.disabled = true;
      input.append(placeholder);
      choices.forEach((choice) => input.append(element("option", { value: choice.value, text: choice.label })));
      if (value !== undefined && value !== null) input.value = String(value);
    } else if (field.type === "textarea") {
      input = element("textarea", { name: field.name, value: value ?? "", attributes });
    } else {
      input = element("input", { type: field.type === "search" ? "search" : field.type, name: field.name, value: value ?? "", attributes });
    }
    return element("label", { className: `field${field.wide ? " field--wide" : ""}` }, [element("span", { text: field.label }), input]);
  }

  lookupLabel(field, item) {
    if (field.name === "id_mesa") return `Mesa ${item.numero_mesa} — ${item.estado || "Disponible"}`;
    if (field.name === "id_pedido") return `Pedido #${item.id_pedido} — ${formatValue(item.valor_total, "currency")} — ${item.estado}`;
    if (field.name === "id_domiciliario") return `${item.nombre} — Domiciliario`;
    return item[field.lookup.label];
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
      if (!writable && !["view-details", "delivery-state", "delivery-incident"].includes(action)) continue;
      if (module.id === "pagos" && record.estado !== "PENDIENTE" && ["edit", "delete"].includes(action)) continue;
      if (module.id === "entregas" && record.estado === "ENTREGADA" && ["edit", "delete"].includes(action)) continue;
      if (module.id === "entregas" && action === "delete" && record.estado !== "PENDIENTE_ASIGNACION") continue;
      if (["payment-approve", "payment-reject"].includes(action) && record.estado !== "PENDIENTE") continue;
      if (action === "delivery-state" && record.estado === "ENTREGADA") continue;
      if (action === "delivery-state" && record.estado === "CON_INCIDENCIA" && !writable) continue;
      if (action === "delivery-incident" && !["ASIGNADA", "RECOGIDA", "EN_CAMINO"].includes(record.estado)) continue;
      const deliveryLabels = {
        PENDIENTE_ASIGNACION: "Asignar", ASIGNADA: "Marcar recogida", RECOGIDA: "Iniciar recorrido",
        EN_CAMINO: "Confirmar entrega", CON_INCIDENCIA: "Reasignar",
      };
      const labels = {
        edit: "Editar", delete: "Eliminar", "toggle-active": record.activo ? "Desactivar" : "Activar",
        "toggle-availability": record.disponible ? "Ocultar" : "Disponible", "table-state": "Cambiar estado",
        "payment-approve": "Aprobar", "payment-reject": "Rechazar", "delivery-state": deliveryLabels[record.estado] || "Avanzar",
        "delivery-incident": "Registrar incidencia", "view-details": "Detalle", "cancel-order": "Cancelar",
      };
      const danger = ["delete", "cancel-order", "payment-reject", "delivery-incident"].includes(action);
      buttons.push(element("button", { className: `button button--small ${danger ? "button--danger" : "button--ghost"}`, type: "button", text: labels[action], dataset: { action, id } }));
    }
    return buttons;
  }

  renderKitchen(orders, role) {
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
      const actions = element("div", { className: "operational-actions" });
      const primaryAction = kitchenPrimaryAction(order, role);
      if (primaryAction) {
        const labels = {
          "kitchen-start": "Iniciar preparación",
          "kitchen-ready": "Marcar como listo",
          "deliver-table": "Marcar como entregado en mesa",
        };
        const tone = primaryAction === "kitchen-ready" ? "button--success" : "button--gold";
        actions.append(element("button", { className: `button ${tone}`, type: "button", text: labels[primaryAction], dataset: { action: primaryAction, id: order.id_pedido } }));
      } else if (order.estado === "LISTO") {
        actions.append(element("span", { className: "badge badge--success", text: "Pedido listo para despacho" }));
      }
      actions.append(element("button", { className: "button button--ghost", type: "button", text: "Ver historial", dataset: { action: "view-history", id: order.id_pedido } }));
      card.append(list, actions);
      grid.append(card);
    });
    this.results.append(grid);
  }

  renderWaiterOrders(orders) {
    clear(this.results);
    document.querySelector("#record-count").textContent = `${orders.length} pedidos propios`;
    if (!orders.length) {
      this.results.append(this.shell.emptyState("Sin pedidos de salón", "Tus pedidos aparecerán aquí cuando registres una mesa."));
      return;
    }
    const grid = element("div", { className: "cards-grid" });
    orders.forEach((order) => {
      const card = element("article", { className: "data-card" }, [
        element("div", { className: "data-card__head" }, [element("h3", { text: `Pedido #${order.id_pedido}` }), this.statusBadge(order.estado)]),
        element("p", { text: `Mesa ${order.id_mesa} · ${formatValue(order.valor_total, "currency")}` }),
      ]);
      const actions = element("div", { className: "operational-actions" });
      if (order.estado === "LISTO") {
        actions.append(element("button", { className: "button button--gold", type: "button", text: "Marcar como entregado en mesa", dataset: { action: "deliver-table", id: order.id_pedido } }));
      } else {
        actions.append(element("span", { className: "badge", text: order.estado === "ENTREGADO" ? "Pedido entregado" : "Esperando a Cocina" }));
      }
      actions.append(element("button", { className: "button button--ghost", type: "button", text: "Ver historial", dataset: { action: "view-history", id: order.id_pedido } }));
      card.append(actions);
      grid.append(card);
    });
    this.results.append(grid);
  }

  renderHistoryPicker(orders) {
    clear(this.results);
    document.querySelector("#record-count").textContent = `${orders.length} pedidos visibles`;
    if (!orders.length) {
      this.results.append(this.shell.emptyState("Sin pedidos visibles", "Cuando tengas pedidos autorizados podrás abrir aquí su seguimiento."));
      return;
    }
    const grid = element("div", { className: "cards-grid" });
    orders.forEach((order) => grid.append(element("article", { className: "data-card" }, [
      element("div", { className: "data-card__head" }, [element("h3", { text: `Pedido #${order.id_pedido}` }), this.statusBadge(order.estado)]),
      element("p", { text: `${order.tipo} · ${formatValue(order.valor_total, "currency")} · ${formatValue(order.fecha_creacion, "datetime")}` }),
      element("div", { className: "operational-actions" }, [
        element("button", { className: "button button--gold", type: "button", text: "Ver seguimiento", dataset: { action: "view-history", id: order.id_pedido } }),
      ]),
    ])));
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
    this.results.append(summary);
    if (order.tipo === "DOMICILIO" && order.entrega) this.results.append(this.deliveryProgress(order.entrega));
    this.results.append(timeline);
  }

  deliveryProgress(delivery) {
    const levels = { PENDIENTE_ASIGNACION: 0, ASIGNADA: 1, RECOGIDA: 2, EN_CAMINO: 3, ENTREGADA: 4 };
    const current = levels[delivery.estado] ?? 0;
    const stages = [
      ["Pedido registrado", null],
      ["Domiciliario asignado", delivery.fecha_asignacion],
      ["Pedido recogido", delivery.fecha_recogida],
      ["En camino", null],
      ["Entregado", delivery.fecha_entrega],
    ];
    const progress = element("div", { className: "delivery-progress" });
    stages.forEach(([label, date], index) => progress.append(element("div", {
      className: `delivery-progress__stage${index < current ? " is-complete" : index === current ? " is-current" : ""}`,
    }, [
      element("i", { attributes: { "aria-hidden": "true" } }),
      element("strong", { text: label }),
      element("span", { text: date ? formatValue(date, "datetime") : index <= current ? "Estado confirmado" : "Pendiente" }),
    ])));
    if (delivery.estado === "CON_INCIDENCIA") progress.append(element("div", { className: "delivery-progress__incident" }, [
      this.statusBadge("CON_INCIDENCIA"),
      element("span", { text: delivery.observacion || "La entrega requiere atención." }),
    ]));
    return element("section", { className: "data-card delivery-tracking" }, [
      element("div", { className: "data-card__head" }, [element("h3", { text: "Seguimiento del domicilio" }), this.statusBadge(delivery.estado)]),
      progress,
    ]);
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
