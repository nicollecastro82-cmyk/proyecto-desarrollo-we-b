import { modulesForRole, ROLE_LABELS } from "../config.js";
import { clear, element } from "../utilidades/dom.js";
import { formatValue, statusTone } from "../utilidades/formatters.js";

export class ShellView {
  constructor() {
    this.welcome = document.querySelector("#experiencia-bienvenida");
    this.mirror = document.querySelector("#mirror");
    this.welcomeContent = document.querySelector("#welcome-content");
    this.loginContent = document.querySelector("#login-content");
    this.appShell = document.querySelector("#app-shell");
    this.sidebar = document.querySelector("#sidebar");
    this.scrim = document.querySelector("#sidebar-scrim");
    this.navigation = document.querySelector("#module-navigation");
    this.dashboard = document.querySelector("#dashboard-view");
    this.moduleView = document.querySelector("#module-view");
    this.sectionTitle = document.querySelector("#section-title");
    this.toastRegion = document.querySelector("#toast-region");
    this.dialog = document.querySelector("#confirm-dialog");
    this.callbacks = {};
    this.bindBaseEvents();
    this.prepareBrandFallback();
    this.createParticles();
  }

  bindBaseEvents() {
    document.querySelector("#entrar").addEventListener("click", () => this.showLogin());
    document.querySelector("#omitir-animacion").addEventListener("click", () => this.showLogin(true));
    document.querySelector("#volver-bienvenida").addEventListener("click", () => this.showWelcome());
    document.querySelector("#sidebar-toggle").addEventListener("click", () => this.sidebar.classList.toggle("sidebar--open"));
    document.querySelector("#mobile-menu").addEventListener("click", () => this.toggleMobileMenu(true));
    this.scrim.addEventListener("click", () => this.toggleMobileMenu(false));
    document.querySelector('[data-route="dashboard"]').addEventListener("click", () => this.callbacks.navigate?.("dashboard"));
  }

  prepareBrandFallback() {
    document.querySelectorAll(".brand-logo").forEach((image) => {
      const showFallback = () => {
        image.hidden = true;
      };
      image.addEventListener("error", showFallback, { once: true });
      if (image.complete && image.naturalWidth === 0) showFallback();
    });
  }

  createParticles() {
    const container = document.querySelector("#particulas");
    for (let index = 0; index < 16; index += 1) container.append(element("i", { className: "particle" }));
  }

  on(name, callback) { this.callbacks[name] = callback; }

  showLogin(skipAnimation = false) {
    this.mirror.classList.add("mirror--entering");
    const delay = skipAnimation || matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 700;
    window.setTimeout(() => {
      this.welcomeContent.hidden = true;
      this.loginContent.hidden = false;
      this.mirror.classList.remove("mirror--entering");
      document.querySelector("#usuario-login").focus();
    }, delay);
  }

  showWelcome() {
    this.loginContent.hidden = true;
    this.welcomeContent.hidden = false;
    this.mirror.classList.remove("mirror--entering");
  }

  showApplication(user) {
    document.querySelector("#session-user").textContent = user.nombre;
    document.querySelector("#session-role").textContent = ROLE_LABELS[user.tipo_usuario] || user.tipo_usuario;
    document.querySelector("#dashboard-greeting").textContent = `Bienvenido, ${user.nombre}. Los datos visibles corresponden a tu rol.`;
    this.renderNavigation(user.tipo_usuario);
    this.appShell.hidden = false;
    this.welcome.classList.add("welcome--leaving");
    window.setTimeout(() => { this.welcome.hidden = true; }, 500);
  }

  showAuthentication() {
    this.appShell.hidden = true;
    this.welcome.hidden = false;
    this.welcome.classList.remove("welcome--leaving");
    this.showLogin(true);
  }

  renderNavigation(role) {
    clear(this.navigation);
    for (const module of modulesForRole(role)) {
      const button = element("button", {
        className: "nav-item", type: "button", dataset: { route: module.id },
        attributes: { title: module.name },
      }, [
        element("span", { className: "nav-item__number", text: module.number }),
        element("span", { className: "nav-item__label", text: module.name }),
      ]);
      button.addEventListener("click", () => this.callbacks.navigate?.(module.id));
      this.navigation.append(button);
    }
  }

  activateRoute(route, title) {
    document.querySelectorAll(".nav-item").forEach((item) => {
      const active = item.dataset.route === route;
      item.classList.toggle("nav-item--active", active);
      if (active) item.setAttribute("aria-current", "page"); else item.removeAttribute("aria-current");
    });
    this.sectionTitle.textContent = title;
    this.dashboard.hidden = route !== "dashboard";
    this.moduleView.hidden = route === "dashboard";
    this.toggleMobileMenu(false);
    document.querySelector("#contenido-principal").focus({ preventScroll: true });
  }

  toggleMobileMenu(open) {
    this.sidebar.classList.toggle("sidebar--open", open);
    this.scrim.hidden = !open;
  }

  setDatabaseStatus(online) {
    const status = document.querySelector("#database-status");
    status.classList.toggle("status-dot--offline", !online);
    status.lastChild.textContent = online ? " PostgreSQL conectado" : " PostgreSQL sin conexión";
  }

  renderDashboard(result, availableModules) {
    const { role, data } = result;
    const categories = data.categories || [];
    const products = data.products || [];
    const tables = data.tables || [];
    const users = data.users || [];
    const orders = data.orders || [];
    const payments = data.payments || [];
    const deliveries = data.deliveries || [];
    const count = (items, state) => items.filter((item) => item.estado === state).length;
    const metricsByRole = {
      ADMINISTRADOR: [
        ["Categorías activas", categories.filter((item) => item.activo).length],
        ["Productos disponibles", products.filter((item) => item.disponible && item.activo !== false).length],
        ["Mesas libres", count(tables, "LIBRE")],
        ["Usuarios activos", users.filter((item) => item.activo).length],
        ["Pedidos pendientes", count(orders, "PENDIENTE")],
        ["Pagos pendientes", count(payments, "PENDIENTE")],
        ["Entregas en curso", deliveries.filter((item) => !["ENTREGADA"].includes(item.estado)).length],
      ],
      MESERO: [
        ["Mesas libres", count(tables, "LIBRE")], ["Mesas ocupadas", count(tables, "OCUPADA")],
        ["Mis pedidos pendientes", count(orders, "PENDIENTE")], ["En preparación", count(orders, "EN_PREPARACION")],
        ["Listos para mesa", count(orders, "LISTO")],
      ],
      COCINA: [
        ["Pendientes por iniciar", count(orders, "PENDIENTE")], ["En preparación", count(orders, "EN_PREPARACION")],
        ["Listos para despacho", count(orders, "LISTO")], ["Pedidos visibles", orders.length],
      ],
      DOMICILIARIO: [
        ["Asignadas", count(deliveries, "ASIGNADA")], ["Recogidas", count(deliveries, "RECOGIDA")],
        ["En camino", count(deliveries, "EN_CAMINO")], ["Finalizadas", count(deliveries, "ENTREGADA")],
      ],
      CLIENTE: [
        ["Productos disponibles", products.filter((item) => item.disponible && item.activo !== false).length],
        ["Mis pedidos pendientes", count(orders, "PENDIENTE")],
        ["Pedidos activos", orders.filter((item) => !["ENTREGADO", "CANCELADO"].includes(item.estado)).length],
        ["Pedidos entregados", count(orders, "ENTREGADO")],
      ],
    };
    const metrics = metricsByRole[role] || [];
    const metricGrid = document.querySelector("#metric-grid");
    clear(metricGrid);
    metrics.forEach(([label, value]) => metricGrid.append(element("article", { className: "metric-card" }, [
      element("span", { className: "metric-card__label", text: label }),
      element("strong", { className: "metric-card__value", text: value }),
    ])));
    if (!metrics.length) metricGrid.append(this.emptyState("Sin indicadores autorizados", "Tu rol puede trabajar desde las opciones disponibles."));

    const recent = document.querySelector("#recent-orders");
    clear(recent);
    document.querySelector("#dashboard-activity-title").textContent = role === "DOMICILIARIO" ? "Mis entregas recientes" : role === "CLIENTE" ? "Mis pedidos recientes" : role === "COCINA" ? "Cola de preparación" : "Pedidos recientes";
    if (role === "DOMICILIARIO") deliveries.slice(-5).reverse().forEach((delivery) => recent.append(element("div", { className: "compact-list__item" }, [
      element("div", {}, [element("strong", { text: `Entrega #${delivery.id_entrega}` }), element("span", { text: `Pedido #${delivery.id_pedido} · ${delivery.direccion_entrega}` })]),
      element("span", { className: `badge badge--${statusTone(delivery.estado)}`, text: delivery.estado }),
    ])));
    else orders.slice(-5).reverse().forEach((order) => recent.append(element("div", { className: "compact-list__item" }, [
      element("div", {}, [element("strong", { text: `Pedido #${order.id_pedido}` }), element("span", { text: `${order.tipo} · ${formatValue(order.valor_total, "currency")}` })]),
      element("span", { className: `badge badge--${statusTone(order.estado)}`, text: order.estado }),
    ])));
    if (!recent.children.length) recent.append(this.emptyState("Sin pedidos visibles", "Los pedidos aparecerán aquí cuando estén disponibles."));

    const quick = document.querySelector("#quick-actions");
    clear(quick);
    availableModules.slice(0, 8).forEach((module) => {
      const button = element("button", { className: "quick-action", type: "button" }, [
        element("strong", { text: module.number }), element("span", { text: module.name }),
      ]);
      button.addEventListener("click", () => this.callbacks.navigate?.(module.id));
      quick.append(button);
    });
  }

  emptyState(title, message) {
    return element("div", { className: "empty-state" }, [element("strong", { text: title }), element("p", { text: message })]);
  }

  toast(title, message, tone = "info") {
    const toast = element("div", { className: `toast toast--${tone}`, attributes: { role: tone === "error" ? "alert" : "status" } }, [
      element("strong", { text: title }), element("span", { text: message }),
    ]);
    this.toastRegion.append(toast);
    window.setTimeout(() => toast.remove(), 5200);
  }

  confirm(title, message) {
    document.querySelector("#confirm-title").textContent = title;
    document.querySelector("#confirm-message").textContent = message;
    this.dialog.showModal();
    return new Promise((resolve) => {
      this.dialog.addEventListener("close", () => resolve(this.dialog.returnValue === "confirm"), { once: true });
    });
  }

  promptText(title, message, label = "Observación") {
    const textarea = element("textarea", { name: "value", attributes: { required: "", maxlength: "500", rows: "4" } });
    const dialog = element("dialog", { className: "dialog" }, [
      element("form", { attributes: { method: "dialog" } }, [
        element("p", { className: "eyebrow", text: "Registro obligatorio" }),
        element("h2", { text: title }),
        element("p", { text: message }),
        element("label", { className: "field" }, [element("span", { text: label }), textarea]),
        element("div", { className: "dialog__actions" }, [
          element("button", { className: "button button--ghost", value: "cancel", text: "Cancelar" }),
          element("button", { className: "button button--gold", value: "confirm", text: "Guardar" }),
        ]),
      ]),
    ]);
    document.body.append(dialog);
    dialog.showModal();
    textarea.focus();
    return new Promise((resolve) => {
      dialog.addEventListener("close", () => {
        const value = dialog.returnValue === "confirm" ? textarea.value.trim() : null;
        dialog.remove();
        resolve(value || null);
      }, { once: true });
    });
  }
}
