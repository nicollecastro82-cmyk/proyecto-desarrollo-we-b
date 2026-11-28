import unittest

from werkzeug.security import generate_password_hash

from app import create_app, seed_default_roles
from extensions import db
from models import EstadoPedido, Pedido, TipoPedido, TipoUsuario, Usuario


class FrontendAuthTestCase(unittest.TestCase):
    def setUp(self):
        self.app = create_app(
            {
                "TESTING": True,
                "AUTH_REQUIRED": True,
                "SECRET_KEY": "test-only-secret",
                "SQLALCHEMY_DATABASE_URI": "sqlite:///:memory:",
            }
        )
        self.context = self.app.app_context()
        self.context.push()
        db.create_all()
        seed_default_roles()
        admin_role = db.session.scalar(
            db.select(TipoUsuario).where(TipoUsuario.descripcion == "ADMINISTRADOR")
        )
        client_role = db.session.scalar(
            db.select(TipoUsuario).where(TipoUsuario.descripcion == "CLIENTE")
        )
        self.admin = Usuario(
            id_tipo_usuario=admin_role.id_tipo_usuario,
            nombre="Administradora Web",
            usuario_login="admin_web",
            contrasena_hash=generate_password_hash("ClaveWeb123"),
            activo=True,
        )
        self.customer = Usuario(
            id_tipo_usuario=client_role.id_tipo_usuario,
            nombre="Cliente Web",
            usuario_login="cliente_web",
            contrasena_hash=generate_password_hash("ClaveWeb123"),
            activo=True,
        )
        self.other_customer = Usuario(
            id_tipo_usuario=client_role.id_tipo_usuario,
            nombre="Otro Cliente Web",
            usuario_login="otro_cliente_web",
            contrasena_hash=generate_password_hash("ClaveWeb123"),
            activo=True,
        )
        db.session.add_all([self.admin, self.customer, self.other_customer])
        db.session.commit()
        self.client = self.app.test_client()

    def tearDown(self):
        db.session.remove()
        db.drop_all()
        db.engine.dispose()
        self.context.pop()

    def login(self, username="admin_web"):
        response = self.client.post(
            "/api/auth/login",
            json={"usuario_login": username, "contrasena": "ClaveWeb123"},
        )
        self.assertEqual(response.status_code, 200)
        return response.get_json()["csrf_token"]

    def test_frontend_se_sirve_desde_flask_con_cabeceras_seguras(self):
        response = self.client.get("/")
        self.assertEqual(response.status_code, 200)
        self.assertIn(b"PoliRestaurante", response.data)
        self.assertIn("default-src 'self'", response.headers["Content-Security-Policy"])
        response.close()
        asset = self.client.get("/frontend/js/app.js")
        self.assertEqual(asset.status_code, 200)
        asset.close()

    def test_api_requiere_sesion_y_login_crea_sesion_http_only(self):
        denied = self.client.get("/api/categorias")
        self.assertEqual(denied.status_code, 401)
        login = self.client.post(
            "/api/auth/login",
            json={"usuario_login": "admin_web", "contrasena": "ClaveWeb123"},
        )
        self.assertEqual(login.status_code, 200)
        self.assertTrue(login.get_json()["csrf_token"])
        self.assertIn("HttpOnly", login.headers.get("Set-Cookie", ""))
        session = self.client.get("/api/auth/session")
        self.assertEqual(session.status_code, 200)
        self.assertEqual(session.get_json()["datos"]["tipo_usuario"], "ADMINISTRADOR")

    def test_escritura_exige_csrf_y_acepta_token_valido(self):
        token = self.login()
        denied = self.client.post("/api/categorias", json={"nombre": "Sin token"})
        self.assertEqual(denied.status_code, 403)
        created = self.client.post(
            "/api/categorias",
            json={"nombre": "Con token"},
            headers={"X-CSRF-Token": token},
        )
        self.assertEqual(created.status_code, 201)

    def test_cliente_no_administra_categorias_ni_usuarios(self):
        token = self.login("cliente_web")
        self.assertEqual(self.client.get("/api/usuarios").status_code, 403)
        denied = self.client.post(
            "/api/categorias",
            json={"nombre": "Prohibida"},
            headers={"X-CSRF-Token": token},
        )
        self.assertEqual(denied.status_code, 403)

    def test_logout_invalida_la_sesion(self):
        token = self.login()
        response = self.client.post(
            "/api/auth/logout", json={}, headers={"X-CSRF-Token": token}
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(self.client.get("/api/auth/session").status_code, 401)

    def test_cliente_solo_consulta_y_conserva_la_propiedad_de_sus_pedidos(self):
        own_order = Pedido(
            id_cliente=self.customer.id_usuario,
            tipo=TipoPedido.DOMICILIO,
            estado=EstadoPedido.PENDIENTE,
        )
        other_order = Pedido(
            id_cliente=self.other_customer.id_usuario,
            tipo=TipoPedido.DOMICILIO,
            estado=EstadoPedido.PENDIENTE,
        )
        db.session.add_all([own_order, other_order])
        db.session.commit()

        token = self.login("cliente_web")
        response = self.client.get("/api/pedidos")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            [item["id_pedido"] for item in response.get_json()["datos"]],
            [own_order.id_pedido],
        )
        self.assertEqual(
            self.client.get(f"/api/pedidos/{other_order.id_pedido}").status_code,
            403,
        )
        reassignment = self.client.patch(
            f"/api/pedidos/{own_order.id_pedido}",
            json={"id_cliente": self.other_customer.id_usuario},
            headers={"X-CSRF-Token": token},
        )
        self.assertEqual(reassignment.status_code, 403)
        db.session.refresh(own_order)
        self.assertEqual(own_order.id_cliente, self.customer.id_usuario)


if __name__ == "__main__":
    unittest.main()
