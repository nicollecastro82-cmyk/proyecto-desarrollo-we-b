const money = new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 });
const date = new Intl.DateTimeFormat("es-CO", { dateStyle: "medium" });
const dateTime = new Intl.DateTimeFormat("es-CO", { dateStyle: "medium", timeStyle: "short" });

export function formatValue(value, format) {
  if (value === null || value === undefined || value === "") return "—";
  if (format === "currency") return money.format(Number(value));
  if (format === "boolean") return value ? "Activo" : "Inactivo";
  if (format === "date") return date.format(new Date(`${value}T00:00:00`));
  if (format === "datetime") return dateTime.format(new Date(value));
  return String(value);
}

export function statusTone(value) {
  const normalized = String(value ?? "").toUpperCase();
  if (["ACTIVO", "APROBADO", "ENTREGADO", "ENTREGADA", "LIBRE", "LISTO", "DISPONIBLE"].includes(normalized)) return "success";
  if (["PENDIENTE", "PENDIENTE_ASIGNACION", "EN_PREPARACION", "ASIGNADA", "RECOGIDA", "EN_CAMINO", "OCUPADA"].includes(normalized)) return "warning";
  if (["CANCELADO", "RECHAZADO", "CON_INCIDENCIA", "FUERA_DE_SERVICIO", "INACTIVO"].includes(normalized)) return "danger";
  return "info";
}

export function errorMessage(error) {
  return error?.message || "No fue posible completar la operación.";
}
