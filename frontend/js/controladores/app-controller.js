import { MODULE_BY_ID, modulesForRole } from "../config.js";

export class AppController {
  constructor({ auth, dashboard, modules, shell }) {
    this.auth = auth;
    this.dashboard = dashboard;
    this.modules = modules;
    this.shell = shell;
    shell.on("navigate", (route) => this.navigate(route));
    modules.onNavigate = (route, context) => this.navigate(route, context);
    auth.onAuthenticated = () => this.startSession();
  }

  async init() {
    const restored = await this.auth.restore();
    if (!restored) this.shell.showWelcome();
  }

  async startSession() {
    await this.navigate("dashboard");
  }

  async navigate(route, context = {}) {
    if (!this.auth.user) return;
    if (route === "dashboard") {
      this.shell.activateRoute("dashboard", "Panel principal");
      await this.dashboard.load();
      return;
    }
    const module = MODULE_BY_ID[route];
    if (!module || !modulesForRole(this.auth.user.tipo_usuario).some((item) => item.id === route)) {
      this.shell.toast("Acceso restringido", "Tu rol no tiene acceso a esta funcionalidad.", "error");
      return;
    }
    this.shell.activateRoute(route, module.name);
    await this.modules.open(route, context);
  }
}
