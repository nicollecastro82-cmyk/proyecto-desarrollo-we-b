"""Reglas de negocio de Pedido compartidas por REST, ORM y Driver."""


ORDER_TRANSITIONS = {
    "PENDIENTE": {"EN_PREPARACION", "CANCELADO"},
    "EN_PREPARACION": {"LISTO", "CANCELADO"},
    "LISTO": {"ENTREGADO"},
    "ENTREGADO": set(),
    "CANCELADO": set(),
}

EDITABLE_ORDER_STATES = {"PENDIENTE"}
KITCHEN_ROLES = {"COCINA", "ADMINISTRADOR"}
DELIVERY_ROLES = {"DOMICILIARIO", "ADMINISTRADOR"}
CANCELLATION_ROLES = {"CLIENTE", "MESERO", "ADMINISTRADOR"}


def enum_value(value):
    """Normaliza enums de SQLAlchemy y cadenas sin acoplar las reglas al ORM."""

    return getattr(value, "value", value)


def salon_table_can_be_released(order):
    """La mesa se libera solo cuando el pedido fue entregado y su pago aprobado."""

    payment = getattr(order, "pago", None)
    return (
        enum_value(getattr(order, "tipo", None)) == "SALON"
        and enum_value(getattr(order, "estado", None)) == "ENTREGADO"
        and payment is not None
        and enum_value(getattr(payment, "estado", None)) == "APROBADO"
    )

