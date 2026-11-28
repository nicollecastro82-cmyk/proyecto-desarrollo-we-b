import test from "node:test";
import assert from "node:assert/strict";

import { MODULES } from "../js/config.js";
import { coerceFieldValue } from "../js/utilidades/dom.js";
import { CartModel } from "../js/modelos/cart-model.js";
import { RestaurantService } from "../js/servicios/restaurant-service.js";
import { kitchenPrimaryAction } from "../js/vistas/module-view.js";

const expected = [
  "Gestionar categorías", "Gestionar productos y menú", "Gestionar mesas",
  "Gestionar usuarios", "Gestionar roles", "Iniciar sesión", "Gestionar horarios",
  "Registrar pedidos en salón", "Registrar pedidos a domicilio", "Gestionar detalle del pedido",
  "Consultar y filtrar pedidos en Cocina", "Actualizar estado de preparación",
  "Gestionar pagos", "Gestionar domicilios y entregas", "Consultar estado e historial de pedidos",
];

test("expone exactamente las quince funcionalidades oficiales", () => {
  assert.equal(MODULES.length, 15);
  assert.deepEqual(MODULES.map((module) => module.name), expected);
  assert.deepEqual(MODULES.map((module) => module.number), Array.from({ length: 15 }, (_, index) => String(index + 1).padStart(2, "0")));
});

test("cada funcionalidad tiene roles, descripción y un tipo de interfaz", () => {
  for (const module of MODULES) {
    assert.ok(module.id);
    assert.ok(module.description);
    assert.ok(module.kind);
    assert.ok(module.roles.length > 0);
  }
});

test("los recursos CRUD apuntan a endpoints reales", () => {
  const resources = MODULES.filter((module) => ["resource", "orders"].includes(module.kind));
  assert.ok(resources.length >= 9);
  resources.forEach((module) => assert.match(module.endpoint, /^\//));
});

test("las claves forÃ¡neas de selectores se envÃ­an como enteros", () => {
  const lookupFields = MODULES.flatMap((module) => module.fields || [])
    .filter((field) => field.lookup);

  assert.ok(lookupFields.some((field) => field.name === "id_producto"));
  for (const field of lookupFields) {
    assert.equal(coerceFieldValue(field, "41"), 41, field.name);
  }
  assert.equal(coerceFieldValue({ type: "select" }, "EN_PREPARACION"), "EN_PREPARACION");
});

test("el carrito agrupa productos repetidos y calcula cantidades y total", () => {
  const cart = new CartModel();
  const burger = { id_producto: 12, nombre: "Hamburguesa", precio: "25000.00" };
  const soda = { id_producto: 21, nombre: "Gaseosa", precio: "5000.00" };

  cart.add(burger, 2);
  cart.add(soda, 3);
  cart.add(burger, 1);

  assert.equal(cart.size, 2);
  assert.deepEqual(cart.details(), [
    { id_producto: 12, cantidad: 3 },
    { id_producto: 21, cantidad: 3 },
  ]);
  assert.equal(cart.total(), 90000);
  cart.decrement(12);
  cart.remove(21);
  assert.deepEqual(cart.details(), [{ id_producto: 12, cantidad: 2 }]);
});

test("el dashboard consulta únicamente los datos permitidos para cada rol", async () => {
  const calls = [];
  const service = new RestaurantService({
    get: async (path) => {
      calls.push(path);
      return { datos: [] };
    },
  });

  await service.dashboard("CLIENTE");
  assert.deepEqual(calls, ["/productos", "/api/pedidos"]);
  calls.length = 0;

  await service.dashboard("DOMICILIARIO");
  assert.deepEqual(calls, ["/api/entregas"]);
  calls.length = 0;

  await service.dashboard("COCINA");
  assert.deepEqual(calls, ["/api/cocina/pedidos"]);
});

test("el administrador puede entregar en mesa, pero Cocina no entrega ni cierra domicilios", () => {
  const salonReady = { estado: "LISTO", tipo: "SALON" };
  const deliveryReady = { estado: "LISTO", tipo: "DOMICILIO" };

  assert.equal(kitchenPrimaryAction(salonReady, "ADMINISTRADOR"), "deliver-table");
  assert.equal(kitchenPrimaryAction(salonReady, "COCINA"), null);
  assert.equal(kitchenPrimaryAction(deliveryReady, "ADMINISTRADOR"), null);
});
