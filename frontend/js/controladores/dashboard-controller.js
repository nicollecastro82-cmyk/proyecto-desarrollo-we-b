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
    try {
      const data = await this.service.dashboard();
      this.shell.renderDashboard(data, modulesForRole(user.tipo_usuario));
      this.shell.setDatabaseStatus(true);
    } catch (error) {
      this.shell.setDatabaseStatus(false);
      this.shell.toast("Indicadores", errorMessage(error), "error");
    }
  }
}
