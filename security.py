"""Autenticación de sesión, CSRF y autorización central para la API web."""

from __future__ import annotations

import hmac

from flask import g, request, session

from api_utils import ApiError
from extensions import db
from models import Usuario


SAFE_METHODS = {"GET", "HEAD", "OPTIONS"}
ALL_ROLES = {"ADMINISTRADOR", "COCINA", "MESERO", "CLIENTE", "DOMICILIARIO"}
PUBLIC_ENDPOINTS = {
    "health",
    "frontend_index",
    "frontend_asset",
    "usuarios.login",
}


def current_user():
    """Devuelve el usuario autenticado cargado por ``before_request``."""

    return getattr(g, "current_user", None)


def current_role():
    user = current_user()
    if user is None or user.tipo_usuario is None:
        return None
    return user.tipo_usuario.descripcion.upper()


def require_current_user():
    user = current_user()
    if user is None:
        raise ApiError("Debes iniciar sesión.", 401, "AUTHENTICATION_REQUIRED")
    return user


def _roles_for_request(endpoint: str, method: str):
    """Permisos mínimos de cada módulo; las reglas de negocio siguen en sus rutas."""

    read_only = method in SAFE_METHODS
    if endpoint.startswith("categorias.") or endpoint.startswith("productos."):
        return ALL_ROLES if read_only else {"ADMINISTRADOR"}
    if endpoint.startswith("mesas."):
        return {"ADMINISTRADOR", "MESERO"} if read_only else {"ADMINISTRADOR"}
    if endpoint.startswith("usuarios."):
        if endpoint in {"usuarios.session_status", "usuarios.logout"}:
            return ALL_ROLES
        return {"ADMINISTRADOR"}
    if endpoint.startswith("horarios."):
        return {"ADMINISTRADOR"}
    if endpoint.startswith("pagos."):
        return {"ADMINISTRADOR"}
    if endpoint.startswith("entregas."):
        if read_only:
            return {"ADMINISTRADOR", "DOMICILIARIO"}
        if endpoint == "entregas.change_delivery_status":
            return {"ADMINISTRADOR", "DOMICILIARIO"}
        return {"ADMINISTRADOR"}
    if endpoint.startswith("cocina."):
        return {"ADMINISTRADOR", "COCINA"}
    if endpoint.startswith("pedidos."):
        if endpoint == "pedidos.assign_courier":
            return {"ADMINISTRADOR"}
        if endpoint == "pedidos.change_order_status":
            return {"ADMINISTRADOR", "COCINA", "MESERO", "CLIENTE"}
        if endpoint == "pedidos.create_order":
            return {"ADMINISTRADOR", "MESERO", "CLIENTE"}
        if read_only:
            return ALL_ROLES
        return {"ADMINISTRADOR", "MESERO", "CLIENTE"}
    return {"ADMINISTRADOR"}


def _load_session_user():
    user_id = session.get("user_id")
    if not user_id:
        g.current_user = None
        return None
    user = db.session.get(Usuario, user_id)
    if user is None or not user.activo:
        session.clear()
        g.current_user = None
        return None
    g.current_user = user
    return user


def _validate_csrf():
    expected = session.get("csrf_token", "")
    supplied = request.headers.get("X-CSRF-Token", "")
    if not expected or not supplied or not hmac.compare_digest(expected, supplied):
        raise ApiError(
            "El token de seguridad es inválido o ha expirado.",
            403,
            "CSRF_TOKEN_INVALID",
        )


def _validate_actor_identity(user):
    """Impide suplantar al responsable enviado en cambios de estado."""

    if request.method in SAFE_METHODS or current_role() == "ADMINISTRADOR":
        return
    if request.endpoint not in {
        "pedidos.change_order_status",
        "pedidos.cancel_order",
    }:
        return
    payload = request.get_json(silent=True) or {}
    actor_id = payload.get("id_usuario_cambio")
    if actor_id != user.id_usuario:
        raise ApiError(
            "No puedes registrar la acción a nombre de otro usuario.",
            403,
            "ACTOR_IDENTITY_MISMATCH",
        )


def init_security(app):
    """Registra controles de acceso y cabeceras defensivas en una aplicación."""

    @app.before_request
    def authenticate_and_authorize():
        if request.method == "OPTIONS":
            return None

        user = _load_session_user()
        endpoint = request.endpoint or ""
        if endpoint in PUBLIC_ENDPOINTS:
            return None
        if not app.config.get("AUTH_REQUIRED", True):
            return None
        if not (
            request.path.startswith("/api/")
            or request.path.startswith("/productos")
            or request.path.startswith("/mesas")
        ):
            return None
        if user is None:
            raise ApiError("Debes iniciar sesión.", 401, "AUTHENTICATION_REQUIRED")

        role = current_role()
        allowed = _roles_for_request(endpoint, request.method)
        if role not in allowed:
            raise ApiError(
                "Tu rol no tiene permiso para realizar esta operación.",
                403,
                "AUTHORIZATION_REQUIRED",
                {"roles_permitidos": sorted(allowed)},
            )
        if request.method not in SAFE_METHODS:
            _validate_csrf()
            _validate_actor_identity(user)
        return None

    @app.after_request
    def apply_security_headers(response):
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        response.headers.setdefault("X-Frame-Options", "DENY")
        response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
        response.headers.setdefault(
            "Permissions-Policy", "camera=(), microphone=(), geolocation=()"
        )
        response.headers.setdefault(
            "Content-Security-Policy",
            "default-src 'self'; img-src 'self' data:; style-src 'self'; "
            "script-src 'self'; connect-src 'self'; font-src 'self'; "
            "base-uri 'self'; form-action 'self'",
        )
        return response
