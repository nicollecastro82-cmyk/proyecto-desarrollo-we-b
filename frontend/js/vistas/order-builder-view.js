import { clear, element } from "../utilidades/dom.js";
import { formatValue, statusTone } from "../utilidades/formatters.js";

export class OrderBuilderView {
  constructor(shell) {
    this.shell = shell;
    this.workflow = document.querySelector("#workflow-content");
    this.generic = document.querySelector("#generic-module-content");
    this.callbacks = {};
    this.products = [];
    this.activeCategory = "TODAS";
    this.search = "";
    this.bindEvents();
  }

  on(name, callback) {
    this.callbacks[name] = callback;
  }

  bindEvents() {
    this.workflow.addEventListener("click", (event) => {
      const button = event.target.closest("[data-order-action]");
      if (!button) return;
      const action = button.dataset.orderAction;
      if (action === "category") {
        this.activeCategory = button.dataset.category;
        this.renderProducts();
        return;
      }
      if (action === "add") {
        const card = button.closest(".menu-product");
        const quantity = Number(card.querySelector(".product-quantity").value);
        this.callbacks.add?.(Number(button.dataset.id), quantity);
        return;
      }
      if (["increment", "decrement", "remove"].includes(action)) {
        this.callbacks[action]?.(Number(button.dataset.id));
        return;
      }
      if (action === "detail" || action === "history") {
        this.callbacks.navigate?.(action, Number(button.dataset.id));
      }
    });

    this.workflow.addEventListener("input", (event) => {
      if (event.target.matches("#menu-search")) {
        this.search = event.target.value.trim().toLocaleLowerCase("es");
        this.renderProducts();
      }
    });

    this.workflow.addEventListener("submit", (event) => {
      if (!event.target.matches("#order-builder-form")) return;
      event.preventDefault();
      if (!event.target.reportValidity()) return;
      const values = Object.fromEntries(new FormData(event.target).entries());
      for (const key of ["id_mesa", "id_mesero", "id_cliente"]) {
        if (values[key]) values[key] = Number(values[key]);
      }
      this.callbacks.confirm?.(values);
    });
  }

  render(module, user, { products, tables = [], people = [], orders = [] }) {
    this.module = module;
    this.user = user;
    this.products = products;
    this.activeCategory = "TODAS";
    this.search = "";
    this.generic.hidden = true;
    this.workflow.hidden = false;
    document.querySelector("#module-refresh").hidden = true;
    document.querySelector("#module-kicker").textContent = `Funcionalidad ${module.number}`;
    document.querySelector("#module-title").textContent = module.name;
    document.querySelector("#module-description").textContent = module.description;
    clear(this.workflow);

    const catalog = element("section", { className: "panel order-catalog" }, [
      element("div", { className: "panel__header" }, [
        element("div", {}, [
          element("p", { className: "eyebrow", text: "Menú disponible" }),
          element("h3", { text: "Elige tus productos" }),
        ]),
        element("span", { className: "badge badge--success", text: `${products.length} disponibles` }),
      ]),
      element("div", { className: "menu-filters" }, [
        element("label", { className: "field field--wide" }, [
          element("span", { text: "Buscar en el menú" }),
          element("input", { id: "menu-search", type: "search", placeholder: "Nombre o descripción" }),
        ]),
        element("div", { id: "category-filters", className: "category-filters", attributes: { "aria-label": "Categorías" } }),
      ]),
      element("div", { id: "order-products", className: "order-products" }),
    ]);

    const form = element("form", { id: "order-builder-form", className: "order-checkout", attributes: { novalidate: "" } });
    form.append(this.contextFields(module, user, tables, people));
    form.append(
      element("div", { className: "cart-heading" }, [
        element("div", {}, [element("p", { className: "eyebrow", text: "Resumen" }), element("h3", { text: "Tu pedido" })]),
        element("span", { id: "cart-count", className: "badge", text: "0 productos" }),
      ]),
      element("div", { id: "cart-items", className: "cart-items" }),
      element("div", { className: "cart-total" }, [
        element("span", { text: "Total estimado" }),
        element("strong", { id: "cart-total", text: formatValue(0, "currency") }),
      ]),
      element("label", { className: "field" }, [
        element("span", { text: "Observaciones del pedido" }),
        element("textarea", { name: "observaciones", maxLength: 500, placeholder: "Ejemplo: sin cebolla o alergias relevantes" }),
      ]),
      element("p", { className: "form-hint", text: "El total definitivo y los precios se validan nuevamente en PostgreSQL." }),
      element("button", { id: "confirm-order", className: "button button--gold button--block", type: "submit", text: "Confirmar pedido completo", disabled: true }),
    );

    const checkout = element("aside", { className: "panel order-cart" }, form);
    this.workflow.append(element("div", { className: "order-builder" }, [catalog, checkout]));
    this.workflow.append(this.ordersSection(orders));
    this.renderCategoryFilters();
    this.renderProducts();
    this.cartContainer = document.querySelector("#cart-items");
  }

  contextFields(module, user, tables, people) {
    const container = element("div", { className: "checkout-context" });
    if (module.fixedValues.tipo === "SALON") {
      container.append(this.selectField(
        "id_mesa",
        "Mesa disponible",
        tables,
        (table) => table.id_mesa,
        (table) => `Mesa ${table.numero_mesa} — Disponible`,
      ));
      if (user.tipo_usuario === "ADMINISTRADOR") {
        container.append(this.selectField("id_mesero", "Mesero responsable", people, (person) => person.id_usuario, (person) => person.nombre));
      } else {
        container.append(this.identityCard("Mesero responsable", user.nombre));
      }
    } else {
      if (user.tipo_usuario === "ADMINISTRADOR") {
        container.append(this.selectField("id_cliente", "Cliente", people, (person) => person.id_usuario, (person) => person.nombre));
      } else {
        container.append(this.identityCard("Pedido para", user.nombre));
      }
      container.append(
        element("label", { className: "field field--wide" }, [
          element("span", { text: "Dirección de entrega *" }),
          element("input", { name: "direccion_entrega", type: "text", maxLength: 250, required: true, autocomplete: "street-address" }),
        ]),
        element("label", { className: "field" }, [
          element("span", { text: "Teléfono de contacto *" }),
          element("input", { name: "telefono_contacto", type: "tel", maxLength: 20, required: true, autocomplete: "tel" }),
        ]),
      );
    }
    return container;
  }

  selectField(name, label, items, value, text) {
    const select = element("select", { name, required: true });
    select.append(element("option", { value: "", text: "Selecciona una opción", disabled: true, selected: true }));
    items.forEach((item) => select.append(element("option", { value: value(item), text: text(item) })));
    return element("label", { className: "field" }, [element("span", { text: `${label} *` }), select]);
  }

  identityCard(label, value) {
    return element("div", { className: "identity-card" }, [element("span", { text: label }), element("strong", { text: value })]);
  }

  renderCategoryFilters() {
    const target = document.querySelector("#category-filters");
    clear(target);
    const categories = ["TODAS", ...new Set(this.products.map((product) => product.categoria?.nombre || "Sin categoría"))];
    categories.forEach((category) => target.append(element("button", {
      className: `category-chip${category === this.activeCategory ? " category-chip--active" : ""}`,
      type: "button",
      text: category === "TODAS" ? "Todas" : category,
      dataset: { orderAction: "category", category },
    })));
  }

  renderProducts() {
    const target = document.querySelector("#order-products");
    if (!target) return;
    clear(target);
    this.renderCategoryFilters();
    const filtered = this.products.filter((product) => {
      const category = product.categoria?.nombre || "Sin categoría";
      const matchesCategory = this.activeCategory === "TODAS" || category === this.activeCategory;
      const haystack = `${product.nombre} ${product.descripcion || ""}`.toLocaleLowerCase("es");
      return matchesCategory && haystack.includes(this.search);
    });
    if (!filtered.length) {
      target.append(this.shell.emptyState("Sin productos", "No hay productos disponibles para esta búsqueda."));
      return;
    }
    const groups = new Map();
    filtered.forEach((product) => {
      const category = product.categoria?.nombre || "Sin categoría";
      if (!groups.has(category)) groups.set(category, []);
      groups.get(category).push(product);
    });
    for (const [category, products] of groups) {
      const grid = element("div", { className: "menu-product-grid" });
      products.forEach((product) => grid.append(this.productCard(product)));
      target.append(element("section", { className: "menu-category" }, [element("h3", { text: category }), grid]));
    }
  }

  productCard(product) {
    return element("article", { className: "menu-product" }, [
      element("div", { className: "menu-product__head" }, [
        element("div", {}, [element("h4", { text: product.nombre }), element("span", { text: product.categoria?.nombre || "Menú" })]),
        element("strong", { text: formatValue(product.precio, "currency") }),
      ]),
      element("p", { text: product.descripcion || "Preparación disponible en el restaurante." }),
      element("div", { className: "menu-product__actions" }, [
        element("label", { className: "quantity-field" }, [
          element("span", { text: "Cantidad" }),
          element("input", { className: "product-quantity", type: "number", min: 1, max: 99, value: 1, inputMode: "numeric" }),
        ]),
        element("button", { className: "button button--secondary", type: "button", text: "Añadir", dataset: { orderAction: "add", id: product.id_producto } }),
      ]),
    ]);
  }

  renderCart(items, total) {
    if (!this.cartContainer) return;
    clear(this.cartContainer);
    if (!items.length) this.cartContainer.append(this.shell.emptyState("Carrito vacío", "Añade uno o varios productos del menú."));
    items.forEach(({ product, quantity, subtotal }) => this.cartContainer.append(element("article", { className: "cart-item" }, [
      element("div", {}, [element("strong", { text: product.nombre }), element("span", { text: formatValue(subtotal, "currency") })]),
      element("div", { className: "cart-item__actions" }, [
        element("button", { className: "icon-button", type: "button", text: "−", dataset: { orderAction: "decrement", id: product.id_producto }, attributes: { "aria-label": `Disminuir ${product.nombre}` } }),
        element("span", { className: "cart-quantity", text: quantity }),
        element("button", { className: "icon-button", type: "button", text: "+", dataset: { orderAction: "increment", id: product.id_producto }, attributes: { "aria-label": `Aumentar ${product.nombre}` } }),
        element("button", { className: "button button--small button--danger", type: "button", text: "Quitar", dataset: { orderAction: "remove", id: product.id_producto } }),
      ]),
    ])));
    document.querySelector("#cart-count").textContent = `${items.length} producto${items.length === 1 ? "" : "s"}`;
    document.querySelector("#cart-total").textContent = formatValue(total, "currency");
    document.querySelector("#confirm-order").disabled = !items.length;
  }

  ordersSection(orders) {
    const list = element("div", { className: "my-orders-grid" });
    orders.forEach((order) => {
      const products = element("div", { className: "compact-list" });
      (order.detalles || []).forEach((detail) => products.append(element("div", { className: "compact-list__item" }, [
        element("strong", { text: `${detail.cantidad} × ${detail.producto}` }),
        element("span", { text: formatValue(detail.subtotal, "currency") }),
      ])));
      list.append(element("article", { className: "data-card" }, [
        element("div", { className: "data-card__head" }, [
          element("h3", { text: `Pedido #${order.id_pedido}` }),
          element("span", { className: `badge badge--${statusTone(order.estado)}`, text: order.estado }),
        ]),
        element("p", { text: `${formatValue(order.fecha_creacion, "datetime")} · ${formatValue(order.valor_total, "currency")}` }),
        products,
        element("div", { className: "table-actions" }, [
          element("button", { className: "button button--small button--ghost", type: "button", text: "Modificar productos", dataset: { orderAction: "detail", id: order.id_pedido } }),
          element("button", { className: "button button--small button--secondary", type: "button", text: "Seguimiento", dataset: { orderAction: "history", id: order.id_pedido } }),
        ]),
      ]));
    });
    if (!orders.length) list.append(this.shell.emptyState("Aún no hay pedidos", "Cuando confirmes tu pedido aparecerá aquí."));
    return element("section", { className: "panel my-orders" }, [
      element("div", { className: "panel__header" }, [
        element("div", {}, [element("p", { className: "eyebrow", text: "Actividad autorizada" }), element("h3", { text: this.module.fixedValues.tipo === "SALON" ? "Mis pedidos de salón" : "Mis pedidos" })]),
      ]),
      list,
    ]);
  }

  setBusy(busy) {
    const button = document.querySelector("#confirm-order");
    if (!button) return;
    button.disabled = busy || !document.querySelector("#cart-items")?.querySelector(".cart-item");
    button.textContent = busy ? "Registrando pedido…" : "Confirmar pedido completo";
  }
}
