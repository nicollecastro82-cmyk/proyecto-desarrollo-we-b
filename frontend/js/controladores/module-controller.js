import { MODULE_BY_ID } from "../config.js";
import { extractData } from "../servicios/http.js";
import { clear } from "../utilidades/dom.js";
import { errorMessage } from "../utilidades/formatters.js";

export class ModuleController {
  constructor(client, service, model, view, shell, getUser) {
    this.client = client;
    this.service = service;
    this.model = model;
    this.view = view;
    this.shell = shell;
    this.getUser = getUser;
    this.currentModule = null;
    this.lookups = {};
    this.records = [];
    this.editing = null;
    this.contextOrderId = null;
    this.onNavigate = null;
    view.on("refresh", () => this.refresh());
    view.on("reset", () => this.resetForm());
    view.on("submit", (values) => this.submit(values));
    view.on("filter", (filters) => this.refresh(filters));
    view.on("action", (action, id) => this.performAction(action, id));
  }

  isWritable(module = this.currentModule) {
    const role = this.getUser()?.tipo_usuario;
    return (module.writeRoles || module.roles || []).includes(role);
  }

  defaults(module) {
    const user = this.getUser();
    const values = {};
    for (const field of module.fields || []) {
      if (field.default !== undefined) values[field.name] = field.default;
      if (field.sessionDefault && (!field.sessionRoles || field.sessionRoles.includes(user.tipo_usuario))) values[field.name] = user.id_usuario;
    }
    if (module.kind === "details" && this.contextOrderId) values.id_pedido = this.contextOrderId;
    return values;
  }

  async open(moduleId, context = {}) {
    const module = MODULE_BY_ID[moduleId];
    if (!module) return;
    this.currentModule = module;
    this.editing = null;
    this.contextOrderId = context.idPedido || null;
    this.view.setLoading();
    try {
      this.lookups = await this.model.lookups(module);
      this.view.renderModule(module, { lookups: this.lookups, writable: this.isWritable(), values: this.defaults(module) });
      await this.refresh();
    } catch (error) { this.handleError(error); }
  }

  async refresh(filters = {}) {
    const module = this.currentModule;
    if (!module) return;
    this.view.setLoading();
    try {
      if (module.kind === "auth") {
        this.view.renderAuth(this.getUser());
      } else if (module.kind === "kitchen") {
        const orders = extractData(await this.client.get(module.endpoint, { params: filters }));
        this.records = orders;
        this.view.setOperationalMode();
        this.view.renderKitchen(orders, this.getUser()?.tipo_usuario);
      } else if (module.kind === "details") {
        const orderId = this.contextOrderId || Number(this.view.form.elements.namedItem("id_pedido")?.value);
        if (!orderId) {
          clear(this.view.results);
          this.view.results.append(this.shell.emptyState("Selecciona un pedido", "Indica el número del pedido para consultar o modificar sus productos."));
          document.querySelector("#record-count").textContent = "0 registros";
          return;
        }
        this.contextOrderId = orderId;
        const records = extractData(await this.client.get(`/api/pedidos/${orderId}/detalles`));
        this.records = records;
        this.view.renderRecords(module, records, this.isWritable());
      } else if (module.kind === "state") {
        const role = this.getUser()?.tipo_usuario;
        const endpoint = role === "MESERO" ? "/api/pedidos" : "/api/cocina/pedidos";
        const params = role === "MESERO" ? { tipo: "SALON" } : filters;
        const orders = extractData(await this.client.get(endpoint, { params }));
        this.records = orders;
        this.view.setOperationalMode();
        if (role === "MESERO") this.view.renderWaiterOrders(orders);
        else this.view.renderKitchen(orders, role);
      } else if (module.kind === "history") {
        if (this.contextOrderId) {
          await this.loadHistory(this.contextOrderId);
        } else {
          const orders = extractData(await this.client.get("/api/pedidos"));
          this.records = orders;
          this.view.setOperationalMode();
          this.view.renderHistoryPicker(orders);
        }
      } else {
        const effectiveFilters = module.id === "productos" && this.getUser().tipo_usuario === "ADMINISTRADOR"
          ? { incluir_inactivos: true, ...filters }
          : filters;
        this.records = await this.model.load(module, effectiveFilters);
        this.view.renderRecords(module, this.records, this.isWritable());
      }
    } catch (error) { this.handleError(error); }
  }

  async submit(values) {
    const module = this.currentModule;
    const user = this.getUser();
    try {
      if (module.kind === "history") {
        await this.loadHistory(values.id_pedido);
        return;
      }
      if (module.kind === "state") {
        const body = { estado: values.estado, id_usuario_cambio: user.id_usuario };
        if (values.observacion) body.observacion = values.observacion;
        const order = extractData(await this.client.patch(`/api/pedidos/${values.id_pedido}/estado`, body));
        const history = extractData(await this.client.get(`/api/pedidos/${values.id_pedido}/historial`));
        this.view.renderHistory(order, history);
        this.shell.toast("Estado actualizado", `El pedido #${values.id_pedido} ahora está ${values.estado}.`, "success");
        return;
      }
      if (module.kind === "details") {
        const orderId = Number(values.id_pedido || this.contextOrderId);
        const body = { ...values };
        delete body.id_pedido;
        if (this.editing) await this.client.patch(`/api/pedidos/${orderId}/detalles/${this.editing.id_detalle}`, body);
        else await this.client.post(`/api/pedidos/${orderId}/detalles`, body);
        this.contextOrderId = orderId;
      } else if (this.editing) {
        await this.service.update(module, this.editing[module.idKey], values);
      } else {
        await this.service.create(module, values);
      }
      this.shell.toast("Operación completada", "Los cambios fueron guardados en PostgreSQL.", "success");
      this.editing = null;
      this.view.renderModule(module, { lookups: this.lookups, writable: this.isWritable(), values: this.defaults(module) });
      await this.refresh();
    } catch (error) { this.handleError(error); }
  }

  resetForm() {
    this.editing = null;
    this.view.renderModule(this.currentModule, { lookups: this.lookups, writable: this.isWritable(), values: this.defaults(this.currentModule) });
  }

  async performAction(action, id) {
    const module = this.currentModule;
    const idKey = module.idKey || "id_pedido";
    const record = this.records.find((item) => Number(item[idKey]) === id);
    if (!record) return;
    if (this.actionInProgress) return;
    this.actionInProgress = true;
    try {
      if (action === "edit") {
        this.editing = record;
        const values = { ...record };
        if (module.id === "productos") values.id_categoria = record.categoria?.id_categoria;
        if (module.kind === "details") values.id_pedido = this.contextOrderId;
        this.view.renderModule(module, { lookups: this.lookups, writable: this.isWritable(), editing: true, values });
        document.querySelector("#module-form-panel").scrollIntoView({ behavior: "smooth", block: "start" });
        return;
      }
      if (action === "view-details") {
        this.onNavigate?.("detalle-pedido", { idPedido: record.id_pedido });
        return;
      }
      if (action === "view-history") {
        if (module.kind === "history") {
          this.contextOrderId = record.id_pedido;
          await this.loadHistory(record.id_pedido);
        } else {
          this.onNavigate?.("historial", { idPedido: record.id_pedido });
        }
        return;
      }
      if (action === "kitchen-start" || action === "kitchen-ready" || action === "deliver-table") {
        const nextState = action === "kitchen-start" ? "EN_PREPARACION" : action === "kitchen-ready" ? "LISTO" : "ENTREGADO";
        if (action === "deliver-table") {
          const confirmed = await this.shell.confirm(
            "Entregar pedido en mesa",
            `Confirma que el pedido #${record.id_pedido} fue entregado al cliente. La mesa permanecerá ocupada hasta que un administrador apruebe el pago.`,
          );
          if (!confirmed) return;
        }
        const body = {
          estado: nextState,
          id_usuario_cambio: this.getUser().id_usuario,
        };
        if (action === "deliver-table") body.observacion = "Pedido entregado en la mesa desde el panel del mesero.";
        await this.client.patch(`/api/pedidos/${record.id_pedido}/estado`, body);
        this.shell.toast("Estado actualizado", `El pedido #${record.id_pedido} ahora está ${nextState}.`, "success");
        await this.refresh();
        return;
      }
      if (action === "delete") {
        const confirmed = await this.shell.confirm("Eliminar registro", "La API aplicará sus reglas de integridad y auditoría. ¿Deseas continuar?");
        if (!confirmed) return;
        if (module.kind === "details") await this.client.delete(`/api/pedidos/${this.contextOrderId}/detalles/${id}`);
        else await this.service.remove(module, id);
      } else if (action === "toggle-active") {
        await this.client.patch(`${module.endpoint}/${id}/estado`, { activo: !record.activo });
      } else if (action === "toggle-availability") {
        await this.client.patch(`/productos/${id}/disponibilidad`, { disponible: !record.disponible });
      } else if (action === "table-state") {
        const next = record.estado === "FUERA_DE_SERVICIO" ? "LIBRE" : record.estado === "LIBRE" ? "FUERA_DE_SERVICIO" : "LIBRE";
        await this.client.patch(`/mesas/${id}/estado`, { estado: next });
      } else if (action === "payment-approve" || action === "payment-reject") {
        if (record.estado !== "PENDIENTE") throw new Error("Este pago ya se encuentra finalizado.");
        const state = action === "payment-approve" ? "APROBADO" : "RECHAZADO";
        const confirmed = await this.shell.confirm(
          `${state === "APROBADO" ? "Aprobar" : "Rechazar"} pago`,
          `Confirma el cambio del pago #${id} a ${state}. Esta decisión quedará registrada.`,
        );
        if (!confirmed) return;
        const body = { estado: state };
        if (state === "APROBADO") {
          body.id_usuario_confirma = this.getUser().id_usuario;
          if (record.metodo === "PSE" && !record.referencia_transaccion) {
            const reference = await this.shell.promptText(
              "Referencia PSE",
              "Ingresa la referencia entregada por el proveedor antes de aprobar el pago.",
              "Referencia de transacción",
            );
            if (!reference) return;
            body.referencia_transaccion = reference;
          }
        }
        await this.client.patch(`/api/pagos/${id}/estado`, body);
      } else if (action === "delivery-state") {
        const changed = await this.advanceDelivery(record);
        if (!changed) return;
      } else if (action === "delivery-incident") {
        const observation = await this.shell.promptText(
          "Registrar incidencia",
          `Describe qué ocurrió con la entrega #${record.id_entrega}.`,
          "Descripción de la incidencia",
        );
        if (!observation) return;
        await this.client.patch(`/api/entregas/${record.id_entrega}/estado`, { estado: "CON_INCIDENCIA", observacion: observation });
      } else if (action === "cancel-order") {
        const confirmed = await this.shell.confirm("Cancelar pedido", "La cancelación es lógica y quedará registrada en el historial.");
        if (!confirmed) return;
        await this.client.delete(`/api/pedidos/${id}`, { id_usuario_cambio: this.getUser().id_usuario, observacion: "Cancelado desde el panel web." });
      }
      this.shell.toast("Operación completada", "La información se actualizó correctamente.", "success");
      await this.refresh();
    } catch (error) { this.handleError(error); }
    finally { this.actionInProgress = false; }
  }

  async advanceDelivery(record) {
    const transitions = {
      PENDIENTE_ASIGNACION: "ASIGNADA", ASIGNADA: "RECOGIDA", RECOGIDA: "EN_CAMINO", EN_CAMINO: "ENTREGADA", CON_INCIDENCIA: "ASIGNADA",
    };
    const next = transitions[record.estado];
    if (!next) throw new Error("La entrega ya no tiene una transición automática disponible.");
    const labels = {
      ASIGNADA: "asignar la entrega", RECOGIDA: "confirmar la recogida", EN_CAMINO: "iniciar el recorrido",
      ENTREGADA: "confirmar la entrega al cliente",
    };
    const confirmed = await this.shell.confirm(
      "Actualizar entrega",
      `¿Deseas ${labels[next] || `cambiar el estado a ${next}`}?`,
    );
    if (!confirmed) return false;
    const body = { estado: next };
    if (next === "ASIGNADA") {
      if (!record.id_domiciliario) throw new Error("Edita primero la entrega para asignar un domiciliario.");
      body.id_domiciliario = record.id_domiciliario;
    }
    await this.client.patch(`/api/entregas/${record.id_entrega}/estado`, body);
    return true;
  }

  async loadHistory(orderId) {
    const [orderPayload, historyPayload] = await Promise.all([
      this.client.get(`/api/pedidos/${orderId}`),
      this.client.get(`/api/pedidos/${orderId}/historial`),
    ]);
    this.contextOrderId = Number(orderId);
    this.view.renderHistory(extractData(orderPayload), extractData(historyPayload));
  }

  handleError(error) {
    if (error.status === 401) {
      this.shell.toast("Sesión vencida", "Inicia sesión nuevamente.", "error");
      this.shell.showAuthentication();
      return;
    }
    this.shell.toast("No se completó la operación", errorMessage(error), "error");
  }
}
