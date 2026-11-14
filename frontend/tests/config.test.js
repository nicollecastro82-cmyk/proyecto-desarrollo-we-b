import test from "node:test";
import assert from "node:assert/strict";

import { MODULES } from "../js/config.js";
import { coerceFieldValue } from "../js/utilidades/dom.js";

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
