import { errorMessage } from "../utilidades/formatters.js";

export class AuthController {
  constructor(service, shell) {
    this.service = service;
    this.shell = shell;
    this.user = null;
    this.onAuthenticated = null;
    this.form = document.querySelector("#login-form");
    this.message = document.querySelector("#login-message");
    this.submit = document.querySelector("#login-submit");
    this.form.addEventListener("submit", (event) => this.handleLogin(event));
    document.querySelector("#mostrar-contrasena").addEventListener("click", (event) => this.togglePassword(event));
    document.querySelector("#logout").addEventListener("click", () => this.logout());
  }

  async restore() {
    try {
      this.user = await this.service.restore();
      this.shell.showApplication(this.user);
      this.onAuthenticated?.(this.user);
      return true;
    } catch (error) {
      if (error.status !== 401) this.shell.toast("Conexión", errorMessage(error), "error");
      return false;
    }
  }

  async handleLogin(event) {
    event.preventDefault();
    if (!this.form.reportValidity()) return;
    this.setLoading(true);
    this.message.textContent = "";
    try {
      this.user = await this.service.login({
        usuario_login: this.form.usuario_login.value.trim(),
        contrasena: this.form.contrasena.value,
      });
      this.form.reset();
      this.shell.showApplication(this.user);
      this.shell.toast("Bienvenido", `Sesión iniciada como ${this.user.tipo_usuario}.`, "success");
      this.onAuthenticated?.(this.user);
    } catch (error) {
      this.message.textContent = errorMessage(error);
    } finally { this.setLoading(false); }
  }

  async logout() {
    try { await this.service.logout(); }
    catch (error) { this.shell.toast("Cierre de sesión", errorMessage(error), "error"); }
    this.user = null;
    this.shell.showAuthentication();
  }

  togglePassword(event) {
    const input = document.querySelector("#contrasena");
    const visible = input.type === "text";
    input.type = visible ? "password" : "text";
    event.currentTarget.textContent = visible ? "Ver" : "Ocultar";
    event.currentTarget.setAttribute("aria-label", visible ? "Mostrar contraseña" : "Ocultar contraseña");
  }

  setLoading(loading) {
    this.submit.disabled = loading;
    this.submit.classList.toggle("is-loading", loading);
  }
}
