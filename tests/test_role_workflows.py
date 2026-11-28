import unittest

from werkzeug.security import generate_password_hash

from app import create_app, seed_default_roles
from extensions import db
from mesas import EstadoMesa, Mesa
from producto import Producto
from models import (
    Categoria,
    DetallePedido,
    Entrega,
    EstadoEntrega,
    EstadoPedido,
    Pedido,
    TipoPedido,
    TipoUsuario,
    Usuario,
)


class RoleWorkflowTestCase(unittest.TestCase):
    def setUp(self):
        self.app = create_app(
            {
                "TESTING": True,
                "AUTH_REQUIRED": True,
                "SECRET_KEY": "role-workflow-test",
                "SQLALCHEMY_DATABASE_URI": "sqlite:///:memory:",
            }
        )
        self.context = self.app.app_context()
        self.context.push()
        db.create_all()
        seed_default_roles()

        self.admin = self.create_user("ADMINISTRADOR", "admin_flujo")
        self.kitchen = self.create_user("COCINA", "cocina_flujo")
        self.waiter = self.create_user("MESERO", "mesero_flujo")
        self.other_waiter = self.create_user("MESERO", "otro_mesero_flujo")
        self.courier = self.create_user("DOMICILIARIO", "domiciliario_flujo")
        self.other_courier = self.create_user("DOMICILIARIO", "otro_domiciliario_flujo")
        self.customer = self.create_user("CLIENTE", "cliente_flujo")

        category = Categoria(nombre="Flujo de prueba", activo=True)
        product = Producto(
            nombre="Producto de prueba",
            descripcion="Producto aislado para verificar transiciones.",
            precio="12000.00",
            categoria=category,
            activo=True,
            disponible=True,
        )
        self.products = [product]
        for index, (name, price) in enumerate(
            [("Bebida de prueba", "5000.00"), ("Acompañamiento de prueba", "7000.00"), ("Postre de prueba", "9000.00")],
            start=2,
        ):
            self.products.append(
                Producto(
                    nombre=name,
                    descripcion=f"Producto {index} del carrito aislado.",
                    precio=price,
                    categoria=category,
                    activo=True,
                    disponible=True,
                )
            )
        table = Mesa(numero_mesa=901, estado=EstadoMesa.OCUPADA)
        self.free_table = Mesa(numero_mesa=902, estado=EstadoMesa.LIBRE)
        self.salon_order = Pedido(
            mesa=table,
            id_mesero=self.waiter.id_usuario,
            tipo=TipoPedido.SALON,
            estado=EstadoPedido.PENDIENTE,
            valor_total="12000.00",
        )
        self.salon_order.detalles.append(
            DetallePedido(producto=product, cantidad=1, precio_unitario="12000.00")
        )
        self.delivery_order = Pedido(
            tipo=TipoPedido.DOMICILIO,
            estado=EstadoPedido.LISTO,
            valor_total="12000.00",
        )
        self.delivery_order.detalles.append(
            DetallePedido(producto=product, cantidad=1, precio_unitario="12000.00")
        )
        self.delivery = Entrega(
            pedido=self.delivery_order,
            id_domiciliario=self.courier.id_usuario,
            direccion_entrega="Calle Demo 90 # 10-20",
            telefono_contacto="3000000090",
            estado=EstadoEntrega.ASIGNADA,
        )
        db.session.add_all([self.salon_order, self.delivery_order, self.free_table, *self.products[1:]])
        db.session.commit()
        self.client = self.app.test_client()

    def create_user(self, role_name, login):
        role = db.session.scalar(
            db.select(TipoUsuario).where(TipoUsuario.descripcion == role_name)
        )
        user = Usuario(
            id_tipo_usuario=role.id_tipo_usuario,
            nombre=login.replace("_", " ").title(),
            usuario_login=login,
            contrasena_hash=generate_password_hash("ClaveFlujo123"),
            activo=True,
        )
        db.session.add(user)
        db.session.flush()
        return user

    def login(self, username):
        response = self.client.post(
            "/api/auth/login",
            json={"usuario_login": username, "contrasena": "ClaveFlujo123"},
        )
        self.assertEqual(response.status_code, 200)
        return response.get_json()["csrf_token"]

    def patch_state(self, order, state, user, token):
        return self.client.patch(
            f"/api/pedidos/{order.id_pedido}/estado",
            json={"estado": state, "id_usuario_cambio": user.id_usuario},
            headers={"X-CSRF-Token": token},
        )

    def tearDown(self):
        db.session.remove()
        db.drop_all()
        db.engine.dispose()
        self.context.pop()

    def test_cocina_prepara_y_deja_listo_pero_no_entrega(self):
        token = self.login(self.kitchen.usuario_login)
        self.assertEqual(self.client.get("/api/cocina/pedidos").status_code, 200)
        self.assertEqual(
            self.patch_state(self.salon_order, "EN_PREPARACION", self.kitchen, token).status_code,
            200,
        )
        self.assertEqual(
            self.patch_state(self.salon_order, "LISTO", self.kitchen, token).status_code,
            200,
        )
        denied = self.patch_state(self.salon_order, "ENTREGADO", self.kitchen, token)
        self.assertEqual(denied.status_code, 403)
        self.assertEqual(denied.get_json()["error"]["codigo"], "ORDER_TRANSITION_FORBIDDEN")

    def test_cliente_registra_un_domicilio_con_cuatro_productos_en_una_transaccion(self):
        token = self.login(self.customer.usuario_login)
        response = self.client.post(
            "/api/pedidos",
            json={
                "tipo": "DOMICILIO",
                "id_cliente": self.customer.id_usuario,
                "direccion_entrega": "Carrera Demo 20 # 30-40",
                "telefono_contacto": "3000000020",
                "detalles": [
                    {"id_producto": product.id_producto, "cantidad": quantity}
                    for product, quantity in zip(self.products, (2, 3, 1, 2))
                ],
            },
            headers={"X-CSRF-Token": token},
        )
        self.assertEqual(response.status_code, 201, response.get_data(as_text=True))
        created = response.get_json()["datos"]
        self.assertEqual(len(created["detalles"]), 4)
        visible = self.client.get("/api/pedidos?incluir_detalles=true").get_json()["datos"]
        self.assertEqual([item["id_pedido"] for item in visible], [created["id_pedido"]])
        self.assertEqual(len(visible[0]["detalles"]), 4)

    def test_mesero_registra_pedido_multiproducto_en_una_mesa_libre(self):
        token = self.login(self.waiter.usuario_login)
        response = self.client.post(
            "/api/pedidos",
            json={
                "tipo": "SALON",
                "id_mesa": self.free_table.id_mesa,
                "id_mesero": self.waiter.id_usuario,
                "detalles": [
                    {"id_producto": self.products[0].id_producto, "cantidad": 2},
                    {"id_producto": self.products[1].id_producto, "cantidad": 1},
                ],
            },
            headers={"X-CSRF-Token": token},
        )
        self.assertEqual(response.status_code, 201, response.get_data(as_text=True))
        self.assertEqual(len(response.get_json()["datos"]["detalles"]), 2)
        db.session.refresh(self.free_table)
        self.assertEqual(self.free_table.estado, EstadoMesa.OCUPADA)

    def test_mesa_se_libera_solo_despues_de_entrega_y_pago_aprobado(self):
        self.salon_order.estado = EstadoPedido.LISTO
        db.session.commit()
        token = self.login(self.waiter.usuario_login)
        response = self.patch_state(self.salon_order, "ENTREGADO", self.waiter, token)
        self.assertEqual(response.status_code, 200)
        db.session.refresh(self.salon_order)
        self.assertEqual(self.salon_order.estado, EstadoPedido.ENTREGADO)
        self.assertEqual(self.salon_order.mesa.estado, EstadoMesa.OCUPADA)

        admin_token = self.login(self.admin.usuario_login)
        payment = self.client.post(
            "/api/pagos",
            json={
                "id_pedido": self.salon_order.id_pedido,
                "metodo": "EFECTIVO",
                "valor": "12000.00",
            },
            headers={"X-CSRF-Token": admin_token},
        )
        self.assertEqual(payment.status_code, 201, payment.get_data(as_text=True))
        approved = self.client.patch(
            f"/api/pagos/{payment.get_json()['datos']['id_pago']}/estado",
            json={
                "estado": "APROBADO",
                "id_usuario_confirma": self.admin.id_usuario,
            },
            headers={"X-CSRF-Token": admin_token},
        )
        self.assertEqual(approved.status_code, 200, approved.get_data(as_text=True))
        db.session.refresh(self.salon_order.mesa)
        self.assertEqual(self.salon_order.mesa.estado, EstadoMesa.LIBRE)

    def test_administrador_no_libera_la_mesa_sin_pago_aprobado(self):
        self.salon_order.estado = EstadoPedido.LISTO
        db.session.commit()
        token = self.login(self.admin.usuario_login)
        response = self.patch_state(self.salon_order, "ENTREGADO", self.admin, token)
        self.assertEqual(response.status_code, 200, response.get_data(as_text=True))
        db.session.refresh(self.salon_order)
        self.assertEqual(self.salon_order.estado, EstadoPedido.ENTREGADO)
        self.assertEqual(self.salon_order.mesa.estado, EstadoMesa.OCUPADA)

    def test_si_el_pago_se_aprueba_primero_la_entrega_posterior_libera_la_mesa(self):
        self.salon_order.estado = EstadoPedido.LISTO
        db.session.commit()
        admin_token = self.login(self.admin.usuario_login)
        payment = self.client.post(
            "/api/pagos",
            json={
                "id_pedido": self.salon_order.id_pedido,
                "metodo": "EFECTIVO",
                "valor": "12000.00",
            },
            headers={"X-CSRF-Token": admin_token},
        )
        payment_id = payment.get_json()["datos"]["id_pago"]
        approved = self.client.patch(
            f"/api/pagos/{payment_id}/estado",
            json={"estado": "APROBADO", "id_usuario_confirma": self.admin.id_usuario},
            headers={"X-CSRF-Token": admin_token},
        )
        self.assertEqual(approved.status_code, 200, approved.get_data(as_text=True))
        db.session.refresh(self.salon_order.mesa)
        self.assertEqual(self.salon_order.mesa.estado, EstadoMesa.OCUPADA)

        waiter_token = self.login(self.waiter.usuario_login)
        delivered = self.patch_state(
            self.salon_order, "ENTREGADO", self.waiter, waiter_token
        )
        self.assertEqual(delivered.status_code, 200, delivered.get_data(as_text=True))
        db.session.refresh(self.salon_order.mesa)
        self.assertEqual(self.salon_order.mesa.estado, EstadoMesa.LIBRE)

    def test_otro_mesero_no_consulta_ni_modifica_el_pedido(self):
        self.salon_order.estado = EstadoPedido.LISTO
        db.session.commit()
        token = self.login(self.other_waiter.usuario_login)
        self.assertEqual(
            self.client.get(f"/api/pedidos/{self.salon_order.id_pedido}").status_code,
            403,
        )
        denied = self.patch_state(self.salon_order, "ENTREGADO", self.other_waiter, token)
        self.assertEqual(denied.status_code, 403)

    def test_domiciliario_solo_ve_sus_entregas_y_completa_su_flujo(self):
        self.login(self.other_courier.usuario_login)
        visible = self.client.get("/api/entregas").get_json()["datos"]
        self.assertEqual(visible, [])
        self.assertEqual(
            self.client.get(f"/api/entregas/{self.delivery.id_entrega}").status_code,
            403,
        )

        token = self.login(self.courier.usuario_login)
        for state in ("RECOGIDA", "EN_CAMINO", "ENTREGADA"):
            response = self.client.patch(
                f"/api/entregas/{self.delivery.id_entrega}/estado",
                json={"estado": state},
                headers={"X-CSRF-Token": token},
            )
            self.assertEqual(response.status_code, 200)
        db.session.refresh(self.delivery_order)
        self.assertEqual(self.delivery_order.estado, EstadoPedido.ENTREGADO)

    def test_domiciliario_no_reactiva_por_si_mismo_una_incidencia(self):
        self.delivery.estado = EstadoEntrega.CON_INCIDENCIA
        self.delivery.observacion = "Dirección temporalmente inaccesible."
        db.session.commit()
        token = self.login(self.courier.usuario_login)
        denied = self.client.patch(
            f"/api/entregas/{self.delivery.id_entrega}/estado",
            json={"estado": "ASIGNADA"},
            headers={"X-CSRF-Token": token},
        )
        self.assertEqual(denied.status_code, 403)
        self.assertEqual(
            denied.get_json()["error"]["codigo"],
            "INCIDENT_REASSIGNMENT_FORBIDDEN",
        )
        admin_token = self.login(self.admin.usuario_login)
        allowed = self.client.patch(
            f"/api/entregas/{self.delivery.id_entrega}/estado",
            json={"estado": "ASIGNADA", "id_domiciliario": self.courier.id_usuario},
            headers={"X-CSRF-Token": admin_token},
        )
        self.assertEqual(allowed.status_code, 200)


if __name__ == "__main__":
    unittest.main()
