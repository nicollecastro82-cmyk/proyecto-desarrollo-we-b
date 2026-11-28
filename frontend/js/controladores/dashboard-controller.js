import { modulesForRole } from "../config.js";
import { errorMessage } from "../utilidades/formatters.js";

export class DashboardController {
  constructor(service, shell, getUser) {
    this.service = service;
    this.shell = shell;
    this.getUser = getUser;
    document.querySelector("#refresh-dashboard").addEventListener("click", () => this.load());
  }

  async load() {
    const user = this.getUser();
    if (!user) return;
    const [healthResult, dashboardResult] = await Promise.allSettled([
      this.service.health(),
      this.service.dashboard(user.tipo_usuario),
    ]);
    this.shell.setDatabaseStatus(healthResult.status === "fulfilled");
    if (dashboardResult.status === "rejected") {
      this.shell.toast("Indicadores", errorMessage(dashboardResult.reason), "error");
      return;
    }
    this.shell.renderDashboard(dashboardResult.value, modulesForRole(user.tipo_usuario));
    if (dashboardResult.value.errors.length) {
      const serverError = dashboardResult.value.errors.find(({ error }) => error.status >= 500 || error.status === 0);
      const denied = dashboardResult.value.errors.filter(({ error }) => error.status === 403).length;
      if (serverError) this.shell.toast("Indicadores incompletos", errorMessage(serverError.error), "error");
      else if (denied) this.shell.toast("Indicadores limitados", "Algunas consultas no están autorizadas para esta sesión.", "info");
    }
  }
}
