import { extractData } from "../servicios/http.js";
import { errorMessage } from "../utilidades/formatters.js";

export class OrderBuilderController {
  constructor(client, cart, view, shell, getUser) {
    this.client = client;
    this.cart = cart;
    this.view = view;
    this.shell = shell;
    this.getUser = getUser;
    this.onNavigate = null;
    view.on("add", (id, quantity) => this.add(id, quantity));
    view.on("increment", (id) => this.updateCart(() => this.cart.increment(id)));
    view.on("decrement", (id) => this.updateCart(() => this.cart.decrement(id)));
    view.on("remove", (id) => this.updateCart(() => this.cart.remove(id)));
    view.on("confirm", (values) => this.confirm(values));
    view.on("navigate", (kind, id) => this.onNavigate?.(kind === "detail" ? "detalle-pedido" : "historial", { idPedido: id }));
  }

  async open(module) {
    this.module = module;
    this.cart.clear();
    const user = this.getUser();
    try {
      const productsPromise = this.client.get("/productos");
      const ordersPromise = this.client.get("/api/pedidos", { params: { tipo: module.fixedValues.tipo, incluir_detalles: true } });
      const tablesPromise = module.fixedValues.tipo === "SALON" ? this.client.get("/mesas", { params: { estado: "LIBRE" } }) : Promise.resolve([]);
      const peoplePromise = user.tipo_usuario === "ADMINISTRADOR" ? this.client.get("/api/usuarios") : Promise.resolve({ datos: [] });
      const [productsPayload, ordersPayload, tablesPayload, peoplePayload] = await Promise.all([productsPromise, ordersPromise, tablesPromise, peoplePromise]);
      this.products = extractData(productsPayload);
      const role = module.fixedValues.tipo === "SALON" ? "MESERO" : "CLIENTE";
      const people = extractData(peoplePayload).filter((person) => person.tipo_usuario === role && person.activo);
      this.view.render(module, user, {
        products: this.products,
        orders: extractData(ordersPayload),
        tables: extractData(tablesPayload),
        people,
      });
      this.renderCart();
    } catch (error) {
      this.handleError(error);
    }
  }

  add(productId, quantity) {
    const product = this.products.find((item) => Number(item.id_producto) === productId);
    if (!product) return;
    try {
      this.cart.add(product, quantity);
      this.renderCart();
      this.shell.toast("Producto añadido", `${product.nombre} está en el carrito.`, "success");
    } catch (error) {
      this.shell.toast("Cantidad inválida", error.message, "error");
    }
  }

  updateCart(change) {
    change();
    this.renderCart();
  }

  renderCart() {
    this.view.renderCart(this.cart.snapshot(), this.cart.total());
  }

  async confirm(values) {
    if (this.submitting) return;
    if (!this.cart.size) {
      this.shell.toast("Carrito vacío", "Agrega al menos un producto.", "error");
      return;
    }
    const user = this.getUser();
    const body = {
      ...this.module.fixedValues,
      ...values,
      detalles: this.cart.details(),
    };
    if (user.tipo_usuario === "CLIENTE") body.id_cliente = user.id_usuario;
    if (user.tipo_usuario === "MESERO") body.id_mesero = user.id_usuario;
    const accepted = await this.shell.confirm(
      "Confirmar pedido",
      `Se registrarán ${this.cart.size} productos por un total estimado de ${this.cart.total().toLocaleString("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 })}.`,
    );
    if (!accepted) return;
    this.submitting = true;
    this.view.setBusy(true);
    try {
      const order = extractData(await this.client.post("/api/pedidos", body));
      this.shell.toast("Pedido confirmado", `El pedido #${order.id_pedido} fue guardado completo.`, "success");
      await this.open(this.module);
    } catch (error) {
      this.handleError(error);
    } finally {
      this.submitting = false;
      this.view.setBusy(false);
    }
  }

  handleError(error) {
    if (error.status === 401) {
      this.shell.toast("Sesión vencida", "Inicia sesión nuevamente.", "error");
      this.shell.showAuthentication();
      return;
    }
    this.shell.toast("No se completó el pedido", errorMessage(error), "error");
  }
}
