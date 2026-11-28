export const API_BASE_URL = "";

export const ROLE_LABELS = {
  ADMINISTRADOR: "Administrador",
  MESERO: "Mesero",
  COCINA: "Cocina",
  DOMICILIARIO: "Domiciliario",
  CLIENTE: "Cliente",
};

const allRoles = Object.keys(ROLE_LABELS);
const admin = ["ADMINISTRADOR"];

const lookup = (endpoint, value, label, params = "") => ({ endpoint, value, label, params });

export const MODULES = [
  {
    id: "categorias", number: "01", name: "Gestionar categorías", kind: "resource", roles: admin,
    description: "Crea, consulta, actualiza y desactiva las categorías que organizan el menú.",
    endpoint: "/api/categorias", listParams: { incluir_inactivas: true }, idKey: "id_categoria",
    writeRoles: admin,
    fields: [
      { name: "nombre", label: "Nombre", type: "text", required: true, maxLength: 80, wide: true },
      { name: "activo", label: "Categoría activa", type: "checkbox", default: true },
    ],
    columns: [
      { key: "id_categoria", label: "ID" }, { key: "nombre", label: "Categoría" },
      { key: "activo", label: "Estado", format: "boolean" },
    ],
    filters: [{ name: "q", label: "Buscar categoría", type: "search" }],
    actions: ["edit", "toggle-active", "delete"], statePath: "estado", stateField: "activo",
  },
  {
    id: "productos", number: "02", name: "Gestionar productos y menú", kind: "resource", roles: allRoles,
    description: "Administra el catálogo gastronómico, sus precios, categorías y disponibilidad.",
    endpoint: "/productos", idKey: "id_producto", rawPayload: true,
    display: "cards", writeRoles: admin, updateMethod: "PATCH",
    fields: [
      { name: "nombre", label: "Nombre del producto", type: "text", required: true, maxLength: 120, wide: true },
      { name: "descripcion", label: "Descripción", type: "textarea", maxLength: 500, wide: true },
      { name: "precio", label: "Precio (COP)", type: "number", required: true, min: 1, step: ".01" },
      { name: "id_categoria", label: "Categoría", type: "select", required: true, lookup: lookup("/api/categorias", "id_categoria", "nombre") },
    ],
    columns: [
      { key: "id_producto", label: "ID" }, { key: "nombre", label: "Producto" },
      { key: "categoria.nombre", label: "Categoría" }, { key: "precio", label: "Precio", format: "currency" },
      { key: "disponible", label: "Disponibilidad", format: "boolean" }, { key: "activo", label: "Activo", format: "boolean" },
    ],
    filters: [{ name: "buscar", label: "Buscar en el menú", type: "search" }],
    actions: ["edit", "toggle-availability", "delete"],
  },
  {
    id: "mesas", number: "03", name: "Gestionar mesas", kind: "resource", roles: ["ADMINISTRADOR", "MESERO"],
    description: "Consulta la ocupación del salón y administra las mesas del restaurante.",
    endpoint: "/mesas", idKey: "id_mesa", rawPayload: true, display: "cards", writeRoles: admin,
    fields: [{ name: "numero_mesa", label: "Número de mesa", type: "number", required: true, min: 1, wide: true }],
    columns: [
      { key: "id_mesa", label: "ID" }, { key: "numero_mesa", label: "Mesa" },
      { key: "estado", label: "Estado", format: "status" },
    ],
    filters: [{ name: "estado", label: "Estado", type: "select", choices: ["", "LIBRE", "OCUPADA", "FUERA_DE_SERVICIO"] }],
    actions: ["edit", "table-state", "delete"],
  },
  {
    id: "usuarios", number: "04", name: "Gestionar usuarios", kind: "resource", roles: admin,
    description: "Registra al equipo y clientes sin exponer contraseñas ni hashes.",
    endpoint: "/api/usuarios", listParams: { incluir_inactivos: true }, idKey: "id_usuario", writeRoles: admin,
    updateMethod: "PATCH",
    fields: [
      { name: "nombre", label: "Nombre completo", type: "text", required: true, maxLength: 120, wide: true },
      { name: "usuario_login", label: "Usuario de acceso", type: "text", required: true, maxLength: 80 },
      { name: "contrasena", label: "Contraseña", type: "password", requiredOnCreate: true, minLength: 8 },
      { name: "correo", label: "Correo", type: "email", maxLength: 120 },
      { name: "telefono", label: "Teléfono", type: "tel", maxLength: 20 },
      { name: "id_tipo_usuario", label: "Rol", type: "select", required: true, lookup: lookup("/api/tipos-usuario", "id_tipo_usuario", "descripcion") },
      { name: "activo", label: "Usuario activo", type: "checkbox", default: true },
    ],
    columns: [
      { key: "id_usuario", label: "ID" }, { key: "nombre", label: "Nombre" },
      { key: "usuario_login", label: "Usuario" }, { key: "tipo_usuario", label: "Rol", format: "status" },
      { key: "correo", label: "Correo" }, { key: "activo", label: "Estado", format: "boolean" },
    ],
    filters: [{ name: "q", label: "Buscar usuario", type: "search" }],
    actions: ["edit", "toggle-active", "delete"],
  },
  {
    id: "roles", number: "05", name: "Gestionar roles", kind: "resource", roles: admin,
    description: "Consulta y administra los tipos de usuario respetando los roles base inmutables.",
    endpoint: "/api/tipos-usuario", idKey: "id_tipo_usuario", writeRoles: admin, updateMethod: "PATCH",
    fields: [{ name: "descripcion", label: "Descripción del rol", type: "text", required: true, maxLength: 50, wide: true }],
    columns: [{ key: "id_tipo_usuario", label: "ID" }, { key: "descripcion", label: "Rol" }],
    actions: ["edit", "delete"],
  },
  {
    id: "autenticacion", number: "06", name: "Iniciar sesión", kind: "auth", roles: allRoles,
    description: "Comprueba la sesión segura, el rol autenticado y el cierre de sesión real.",
  },
  {
    id: "horarios", number: "07", name: "Gestionar horarios", kind: "resource", roles: admin,
    description: "Organiza turnos válidos de empleados y evita cruces horarios.",
    endpoint: "/api/horarios", idKey: "id_horario", writeRoles: admin, updateMethod: "PATCH",
    fields: [
      { name: "id_usuario", label: "Empleado", type: "select", required: true, lookup: { ...lookup("/api/usuarios", "id_usuario", "nombre", "?incluir_inactivos=false"), filterRoles: ["ADMINISTRADOR", "COCINA", "MESERO", "DOMICILIARIO"] } },
      { name: "fecha", label: "Fecha", type: "date", required: true },
      { name: "hora_inicio", label: "Hora de inicio", type: "time", required: true },
      { name: "hora_fin", label: "Hora de fin", type: "time", required: true },
      { name: "observacion", label: "Observación", type: "textarea", maxLength: 250, wide: true },
    ],
    columns: [
      { key: "id_horario", label: "ID" }, { key: "usuario", label: "Empleado" },
      { key: "fecha", label: "Fecha", format: "date" }, { key: "hora_inicio", label: "Inicio" },
      { key: "hora_fin", label: "Fin" }, { key: "observacion", label: "Observación" },
    ],
    filters: [
      { name: "id_usuario", label: "Empleado", type: "select", lookup: { ...lookup("/api/usuarios", "id_usuario", "nombre", "?incluir_inactivos=false"), filterRoles: ["ADMINISTRADOR", "COCINA", "MESERO", "DOMICILIARIO"] } },
      { name: "fecha", label: "Fecha", type: "date" },
    ],
    actions: ["edit", "delete"],
  },
  {
    id: "pedidos-salon", number: "08", name: "Registrar pedidos en salón", kind: "orders", roles: ["ADMINISTRADOR", "MESERO"],
    description: "Registra pedidos vinculados a una mesa libre y al mesero responsable.",
    endpoint: "/api/pedidos", listParams: { tipo: "SALON" }, idKey: "id_pedido", writeRoles: ["ADMINISTRADOR", "MESERO"],
    fixedValues: { tipo: "SALON" }, updateMethod: "PATCH",
    fields: [
      { name: "id_mesa", label: "Mesa", type: "select", required: true, lookup: lookup("/mesas", "id_mesa", "numero_mesa", "?estado=LIBRE") },
      { name: "id_mesero", label: "Mesero", type: "number", required: true, sessionDefault: true, sessionRoles: ["MESERO"] },
      { name: "observaciones", label: "Observaciones", type: "textarea", maxLength: 500, wide: true },
    ],
    columns: [
      { key: "id_pedido", label: "Pedido" }, { key: "id_mesa", label: "Mesa ID" },
      { key: "id_mesero", label: "Mesero ID" }, { key: "estado", label: "Estado", format: "status" },
      { key: "valor_total", label: "Total", format: "currency" }, { key: "fecha_creacion", label: "Creado", format: "datetime" },
    ],
    actions: ["view-details", "edit", "cancel-order"],
  },
  {
    id: "pedidos-domicilio", number: "09", name: "Registrar pedidos a domicilio", kind: "orders", roles: ["ADMINISTRADOR", "CLIENTE"],
    description: "Registra domicilios con cliente, dirección y teléfono de contacto válidos.",
    endpoint: "/api/pedidos", listParams: { tipo: "DOMICILIO" }, idKey: "id_pedido", writeRoles: ["ADMINISTRADOR", "CLIENTE"],
    fixedValues: { tipo: "DOMICILIO" }, updateMethod: "PATCH",
    fields: [
      { name: "id_cliente", label: "Cliente", type: "number", required: true, sessionDefault: true, sessionRoles: ["CLIENTE"] },
      { name: "direccion_entrega", label: "Dirección de entrega", type: "text", requiredOnCreate: true, maxLength: 250, createOnly: true, wide: true },
      { name: "telefono_contacto", label: "Teléfono de contacto", type: "tel", requiredOnCreate: true, maxLength: 20, createOnly: true },
      { name: "observaciones", label: "Observaciones", type: "textarea", maxLength: 500, wide: true },
    ],
    columns: [
      { key: "id_pedido", label: "Pedido" }, { key: "id_cliente", label: "Cliente ID" },
      { key: "estado", label: "Estado", format: "status" }, { key: "valor_total", label: "Total", format: "currency" },
      { key: "fecha_creacion", label: "Creado", format: "datetime" },
    ],
    actions: ["view-details", "edit", "cancel-order"],
  },
  {
    id: "detalle-pedido", number: "10", name: "Gestionar detalle del pedido", kind: "details", roles: ["ADMINISTRADOR", "MESERO", "COCINA", "CLIENTE"],
    description: "Agrega productos, modifica cantidades y consulta totales calculados por PostgreSQL.",
    idKey: "id_detalle", writeRoles: ["ADMINISTRADOR", "MESERO", "CLIENTE"],
    fields: [
      { name: "id_pedido", label: "Pedido", type: "select", required: true, context: true, lookup: lookup("/api/pedidos", "id_pedido", "id_pedido") },
      { name: "id_producto", label: "Producto", type: "select", requiredOnCreate: true, lookup: lookup("/productos", "id_producto", "nombre") },
      { name: "cantidad", label: "Cantidad", type: "number", required: true, min: 1 },
      { name: "comentarios", label: "Comentarios", type: "textarea", maxLength: 500, wide: true },
    ],
    columns: [
      { key: "id_detalle", label: "Detalle" }, { key: "producto", label: "Producto" },
      { key: "cantidad", label: "Cantidad" }, { key: "precio_unitario", label: "Precio", format: "currency" },
      { key: "subtotal", label: "Subtotal", format: "currency" }, { key: "comentarios", label: "Comentarios" },
    ],
    actions: ["edit", "delete"],
  },
  {
    id: "cocina", number: "11", name: "Consultar y filtrar pedidos en Cocina", kind: "kitchen", roles: ["ADMINISTRADOR", "COCINA"],
    description: "Visualiza la cola de cocina por orden de llegada y estado de preparación.",
    endpoint: "/api/cocina/pedidos", idKey: "id_pedido",
    filters: [{ name: "estado", label: "Estado", type: "select", choices: ["", "PENDIENTE", "EN_PREPARACION", "LISTO"] }],
  },
  {
    id: "estado-preparacion", number: "12", name: "Actualizar estado de preparación", kind: "state", roles: ["ADMINISTRADOR", "COCINA", "MESERO"],
    description: "Muestra solamente las acciones permitidas para Cocina o para el mesero responsable.", idKey: "id_pedido",
    fields: [
      { name: "id_pedido", label: "Pedido", type: "number", required: true },
      { name: "estado", label: "Nuevo estado", type: "select", required: true, choices: ["EN_PREPARACION", "LISTO", "ENTREGADO", "CANCELADO"] },
      { name: "observacion", label: "Observación", type: "textarea", maxLength: 500, wide: true },
    ],
  },
  {
    id: "pagos", number: "13", name: "Gestionar pagos", kind: "resource", roles: admin,
    description: "Registra y confirma pagos coherentes con el total real del pedido.",
    endpoint: "/api/pagos", idKey: "id_pago", writeRoles: admin, updateMethod: "PATCH",
    fields: [
      { name: "id_pedido", label: "Pedido", type: "select", requiredOnCreate: true, createOnly: true, lookup: { ...lookup("/api/pedidos", "id_pedido", "id_pedido", "?incluir_detalles=true"), positiveTotal: true, withoutPayment: true } },
      { name: "metodo", label: "Método", type: "select", required: true, choices: ["EFECTIVO", "PSE"] },
      { name: "valor", label: "Valor", type: "number", required: true, min: 1, step: ".01" },
      { name: "referencia_transaccion", label: "Referencia", type: "text", maxLength: 150, wide: true },
    ],
    columns: [
      { key: "id_pago", label: "Pago" }, { key: "id_pedido", label: "Pedido" },
      { key: "metodo", label: "Método" }, { key: "estado", label: "Estado", format: "status" },
      { key: "valor", label: "Valor", format: "currency" }, { key: "fecha_pago", label: "Fecha", format: "datetime" },
    ],
    filters: [{ name: "estado", label: "Estado", type: "select", choices: ["", "PENDIENTE", "APROBADO", "RECHAZADO"] }],
    actions: ["edit", "payment-approve", "payment-reject", "delete"],
  },
  {
    id: "entregas", number: "14", name: "Gestionar domicilios y entregas", kind: "resource", roles: ["ADMINISTRADOR", "DOMICILIARIO"],
    description: "Asigna domiciliarios y acompaña cada entrega hasta su finalización o incidencia.",
    endpoint: "/api/entregas", idKey: "id_entrega", writeRoles: admin, updateMethod: "PATCH",
    fields: [
      { name: "id_pedido", label: "Pedido a domicilio", type: "select", requiredOnCreate: true, createOnly: true, lookup: { ...lookup("/api/pedidos", "id_pedido", "id_pedido", "?tipo=DOMICILIO&incluir_detalles=true"), withoutDelivery: true } },
      { name: "id_domiciliario", label: "Domiciliario", type: "select", lookup: { ...lookup("/api/usuarios", "id_usuario", "nombre"), filterRole: "DOMICILIARIO" } },
      { name: "direccion_entrega", label: "Dirección", type: "text", required: true, maxLength: 250, wide: true },
      { name: "telefono_contacto", label: "Teléfono", type: "tel", required: true, maxLength: 20 },
      { name: "observacion", label: "Observación / incidencia", type: "textarea", maxLength: 500, wide: true },
    ],
    columns: [
      { key: "id_entrega", label: "Entrega" }, { key: "id_pedido", label: "Pedido" },
      { key: "id_domiciliario", label: "Domiciliario" }, { key: "estado", label: "Estado", format: "status" },
      { key: "direccion_entrega", label: "Dirección" }, { key: "fecha_entrega", label: "Entregada", format: "datetime" },
    ],
    filters: [{ name: "estado", label: "Estado", type: "select", choices: ["", "PENDIENTE_ASIGNACION", "ASIGNADA", "RECOGIDA", "EN_CAMINO", "ENTREGADA", "CON_INCIDENCIA"] }],
    actions: ["edit", "delivery-state", "delivery-incident", "delete"],
  },
  {
    id: "historial", number: "15", name: "Consultar estado e historial de pedidos", kind: "history", roles: allRoles,
    description: "Sigue el estado actual del pedido y recorre su línea de tiempo cronológica.",
    fields: [{ name: "id_pedido", label: "Número del pedido", type: "number", required: true, wide: true }],
  },
];

export const MODULE_BY_ID = Object.fromEntries(MODULES.map((module) => [module.id, module]));

export function modulesForRole(role) {
  return MODULES.filter((module) => module.roles.includes(role));
}
