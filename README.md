# PoliRestaurante - aplicación integrada

Aplicación universitaria para la gestión de un restaurante. El proyecto usa una
sola aplicación Flask para la interfaz web y los servicios REST, SQLAlchemy ORM y
PostgreSQL; también incluye una consola independiente con el driver `psycopg`.

## Tecnologías

- Python 3.14.3
- pip 26.2.1
- Flask 3.1.3
- Flask-Cors 6.0.5 (solo se activa para orígenes permitidos explícitamente)
- Flask-SQLAlchemy 3.1.1
- SQLAlchemy 2.1.1
- psycopg y psycopg-binary 3.3.6
- python-dotenv 1.2.3
- PostgreSQL 18.4
- HTML5, CSS3 y JavaScript ES Modules, sin framework de interfaz

## Responsabilidades conservadas

- Yina: Categorías, Usuarios y Roles, Horarios, Pagos y Entregas.
- Nicole: Mesas.
- Valeria: Productos y Menú.
- La integración de Pedido, Detalle, Cocina e Historial conecta esos módulos
  compartidos; no cambia la autoría de los desarrollos originales.

## Las 15 funcionalidades integradas

01. Gestionar categorías
02. Gestionar productos y menú
03. Gestionar mesas
04. Gestionar usuarios
05. Gestionar roles
06. Iniciar sesión
07. Gestionar horarios
08. Registrar pedidos en salón
09. Registrar pedidos a domicilio
10. Gestionar detalle del pedido
11. Consultar y filtrar pedidos en Cocina
12. Actualizar estado de preparación
13. Gestionar pagos
14. Gestionar domicilios y entregas
15. Consultar estado e historial de pedidos

Los nombres proceden de `functionalities.py`, que funciona como catálogo único
para impedir diferencias entre Driver, ORM y Postman.

## Flujos web conectados por rol

La interfaz conserva las 15 funcionalidades académicas, pero ya no obliga a
trabajar como si fueran formularios aislados:

- Cliente: consulta el menú por categorías, arma un carrito con varios
  productos, confirma un único pedido a domicilio y abre sus propios pedidos e
  historial sin escribir identificadores.
- Mesero: selecciona una mesa libre, registra el pedido multiproducto con su
  identidad de sesión y entrega únicamente sus pedidos de salón cuando Cocina
  los deja `LISTO`. El Mesero asignado o el Administrador pueden marcarlo
  `ENTREGADO`, pero la mesa permanece `OCUPADA` hasta que un Administrador
  aprueba el pago del pedido.
- Cocina: trabaja directamente sobre las tarjetas de la cola. Solo puede pasar
  `PENDIENTE → EN_PREPARACION → LISTO`; no dispone de una acción para entregar.
- Domiciliario: visualiza solo sus entregas y usa acciones explícitas para
  recoger, iniciar el recorrido, confirmar la entrega o registrar una
  incidencia.
- Administrador: conserva los CRUD, usa selectores legibles para empleados,
  pedidos y domiciliarios, y confirma expresamente pagos y asignaciones.

El alta de un pedido y todos los elementos del carrito se ejecuta en una sola
transacción en `POST /api/pedidos`. Si un producto no existe, está inactivo, no
está disponible o tiene una cantidad inválida, se revierte la operación completa
y no queda un pedido vacío ni una mesa ocupada. Los endpoints separados de
detalle continúan disponibles para la funcionalidad 10 y para compatibilidad.

Cada dashboard consulta únicamente servicios permitidos para el rol. El texto
“PostgreSQL conectado” depende de una respuesta satisfactoria de `/api/salud` y
no de una consulta administrativa que pueda devolver `403`.

## Correspondencia 1 a 1

| N.º | Funcionalidad | Menú Driver | Menú ORM | Carpeta Postman | Endpoints asociados | Estado de pruebas |
|---:|---|---|---|---|---|---|
| 01 | Gestionar categorías | 01 | 01 | 01. Gestionar categorías | `/api/categorias` | Automatizada; colección validada |
| 02 | Gestionar productos y menú | 02 | 02 | 02. Gestionar productos y menú | `/productos` | Automatizada; colección validada |
| 03 | Gestionar mesas | 03 | 03 | 03. Gestionar mesas | `/mesas` | Automatizada; colección validada |
| 04 | Gestionar usuarios | 04 | 04 | 04. Gestionar usuarios | `/api/usuarios` | Automatizada; colección validada |
| 05 | Gestionar roles | 05 | 05 | 05. Gestionar roles | `/api/tipos-usuario` | Automatizada; colección validada |
| 06 | Iniciar sesión | 06 | 06 | 06. Iniciar sesión | `/api/auth/login` | Automatizada; colección validada |
| 07 | Gestionar horarios | 07 | 07 | 07. Gestionar horarios | `/api/horarios` | Automatizada; colección validada |
| 08 | Registrar pedidos en salón | 08 | 08 | 08. Registrar pedidos en salón | `/api/pedidos` (`SALON`) | Automatizada; colección validada |
| 09 | Registrar pedidos a domicilio | 09 | 09 | 09. Registrar pedidos a domicilio | `/api/pedidos` (`DOMICILIO`) | Automatizada; colección validada |
| 10 | Gestionar detalle del pedido | 10 | 10 | 10. Gestionar detalle del pedido | `/api/pedidos/{id}/detalles` | Automatizada; colección validada |
| 11 | Consultar y filtrar pedidos en Cocina | 11 | 11 | 11. Consultar y filtrar pedidos en Cocina | `/api/cocina/pedidos` | Automatizada; colección validada |
| 12 | Actualizar estado de preparación | 12 | 12 | 12. Actualizar estado de preparación | `/api/pedidos/{id}/estado` | Automatizada; colección validada |
| 13 | Gestionar pagos | 13 | 13 | 13. Gestionar pagos | `/api/pagos` | Automatizada; colección validada |
| 14 | Gestionar domicilios y entregas | 14 | 14 | 14. Gestionar domicilios y entregas | `/api/pedidos/{id}/domiciliario`, `/api/entregas` | Automatizada; colección validada |
| 15 | Consultar estado e historial de pedidos | 15 | 15 | 15. Consultar estado e historial de pedidos | `/api/pedidos/{id}`, `/api/pedidos/{id}/historial` | Automatizada; colección validada |

"Colección validada" significa que su JSON, las 15 carpetas, las variables y
los scripts JavaScript fueron comprobados automáticamente. La ejecución visual en
la aplicación Postman sigue siendo una comprobación manual del usuario.

## Configuración

Activa el entorno e instala las dependencias solo si hace falta:

```powershell
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
```

El archivo `.env` local debe contener una URL como esta. No publiques ese archivo
ni la contraseña:

```text
DATABASE_URL=postgresql+psycopg://postgres:CONTRASEÑA@localhost:5433/polirestaurante
```

## Base de datos

El esquema `public` contiene las 11 tablas del modelo oficial:

```text
categoria          producto             mesa
tipo_usuario       usuario              horario_empleado
pedido             detalle_pedido       pago
entrega            historial_estado
```

Las migraciones no destruyen datos y son idempotentes:

- `001_crear_mesa_y_producto.sql`: Mesa, Producto y `estado_mesa`.
- `002_crear_pedido.sql`: Pedido, `tipo_pedido`, `estado_pedido` y relaciones.
- `003_crear_detalle_e_historial.sql`: Detalle, Historial, claves foráneas,
  restricciones e índices. Su trigger recalcula `pedido.valor_total` al insertar,
  actualizar o eliminar detalles.

Las tres se ejecutaron sobre la base configurada. Para comprobar las 11 tablas sin
modificar datos:

```powershell
.\.venv\Scripts\python.exe -m tests.verificar_esquema_postgresql
```

No es necesario usar SQLite para ejecutar el proyecto. SQLite en memoria se usa
únicamente para aislar las pruebas unitarias.

## Datos de demostración

`scripts/cargar_datos_demo.py` agrega un restaurante ficticio relacionado sobre
las 11 tablas oficiales. La carga usa una transacción, reconoce sus registros por
marcadores `[DEMO]`, conserva los datos anteriores y puede ejecutarse varias veces
sin duplicar información.

La contraseña de las cuentas demo no está escrita en el código ni en el README.
Defínela solo para la terminal actual y elimínala al terminar:

```powershell
$env:POLIRESTAURANTE_DEMO_PASSWORD = "ELIGE_UNA_CLAVE_DEMO_SEGURA"
.\.venv\Scripts\python.exe scripts\cargar_datos_demo.py
Remove-Item Env:\POLIRESTAURANTE_DEMO_PASSWORD
```

Para verificar posteriormente los datos sin insertar ni modificar registros:

```powershell
.\.venv\Scripts\python.exe scripts\cargar_datos_demo.py --verify-only
```

Usuarios disponibles: `demo_admin`, `demo_cocina`, `demo_mesero_1`,
`demo_mesero_2`, `demo_cliente_1`, `demo_cliente_2` y `demo_domiciliario`.
Todos usan la contraseña que se proporcionó mediante la variable de entorno al
crear la carga.

## Ejecutar Flask

Desde la carpeta del proyecto ejecuta solamente:

```powershell
.\.venv\Scripts\python.exe -m flask --app app run --debug
```

La aplicación web y la API quedan disponibles en `http://127.0.0.1:5000`.
Abre esa dirección en el navegador para ver la introducción, iniciar sesión y
entrar al panel correspondiente al rol. Comprueba la conexión con:

```text
GET /api/salud
```

`app.py` es el punto de entrada común. `main.py` y `api_mesas.py` conservan los
blueprints originales de Productos y Mesas, pero no se ejecutan como aplicaciones
separadas.

## Interfaz web y seguridad

El frontend está en `frontend/` y utiliza HTML semántico, CSS responsive y
JavaScript ES Modules con separación Modelo-Vista-Controlador. Presenta las mismas
15 funcionalidades de Driver, ORM y Postman, pero solo muestra a cada persona los
módulos autorizados para su rol.

Flask mantiene la sesión en una cookie `HttpOnly` y exige un token CSRF en POST,
PUT, PATCH y DELETE. Los permisos y la propiedad de pedidos y entregas se validan
en el servidor; ocultar un botón en la interfaz no se considera una autorización.
Para despliegue configura una `SECRET_KEY` estable y secreta y, con HTTPS,
`SESSION_COOKIE_SECURE=true`.

El logo oficial está incluido como
`frontend/assets/logo/polirestaurante-logo.png`. La interfaz conserva su proporción
original y mantiene un rótulo tipográfico únicamente como respaldo si el recurso
no pudiera cargarse.

## Consola Driver y consola ORM

Son dos implementaciones distintas sobre la misma base:

- `consola_driver.py` usa `psycopg` y SQL parametrizado. No importa Flask,
  SQLAlchemy ni los modelos ORM.
- `consola_orm.py` abre el menú de servicios Flask respaldados por los modelos y la
  sesión de SQLAlchemy.

Selector de las dos tareas:

```powershell
.\.venv\Scripts\python.exe consola.py
```

Driver directamente:

```powershell
.\.venv\Scripts\python.exe consola_driver.py
```

ORM directamente:

```powershell
.\.venv\Scripts\python.exe consola_orm.py
```

Cada consola muestra un menú con exactamente las 15 funcionalidades. En las
actualizaciones, `Enter` conserva el dato actual cuando el menú lo indica.

## Endpoints REST

### Categorías, usuarios, roles y horarios

```text
GET/POST                 /api/categorias
GET/PUT/PATCH/DELETE     /api/categorias/{id}
PATCH                    /api/categorias/{id}/estado

GET/POST                 /api/tipos-usuario
GET/PUT/PATCH/DELETE     /api/tipos-usuario/{id}
GET/POST                 /api/usuarios
GET/PUT/PATCH/DELETE     /api/usuarios/{id}
PATCH                    /api/usuarios/{id}/estado
POST                     /api/auth/login
GET                      /api/auth/session
POST                     /api/auth/logout

GET/POST                 /api/horarios
GET/PUT/PATCH/DELETE     /api/horarios/{id}
```

Categorías y Usuarios usan desactivación lógica. Por defecto, Categorías solo
lista registros activos. Las contraseñas se guardan como hashes de Werkzeug y nunca
se devuelven en JSON.

### Mesas y productos

```text
GET/POST                 /mesas
GET/PUT                  /mesas/{id}
PATCH                    /mesas/{id}/estado

GET/POST                 /productos
GET/PUT/PATCH/DELETE     /productos/{id}
PATCH                    /productos/{id}/disponibilidad
```

Productos reutiliza `producto.id_categoria -> categoria.id_categoria`; no existe
otro CRUD de Categorías. El menú público oculta productos inactivos, no disponibles
o pertenecientes a categorías inactivas. Mesas conserva los registros y administra
los estados `LIBRE`, `OCUPADA` y `FUERA_DE_SERVICIO`.

### Pedidos, detalle, Cocina e historial

```text
GET/POST                 /api/pedidos
GET/PUT/PATCH/DELETE     /api/pedidos/{id}
GET/POST                 /api/pedidos/{id}/detalles
PUT/PATCH/DELETE         /api/pedidos/{id}/detalles/{id_detalle}
PATCH                    /api/pedidos/{id}/estado
PATCH                    /api/pedidos/{id}/domiciliario
GET                      /api/pedidos/{id}/historial
GET                      /api/cocina/pedidos?estado=PENDIENTE
```

Un pedido `SALON` exige una mesa libre y un usuario `MESERO`; al crearlo ocupa la
mesa y, si se cancela, la libera. Después de la entrega en mesa solo se libera
cuando el pago queda `APROBADO` por un Administrador. Un pedido `DOMICILIO` exige un cliente,
dirección y teléfono, y crea sus datos de Entrega en la misma transacción.

Solo se agregan productos activos y disponibles. La cantidad debe ser positiva y el
precio se conserva en el detalle. El total se calcula a partir de los detalles. Las
transiciones permitidas son:

```text
PENDIENTE -> EN_PREPARACION | CANCELADO
EN_PREPARACION -> LISTO | CANCELADO
LISTO -> ENTREGADO
```

Los cambios a `EN_PREPARACION` y `LISTO` requieren un usuario de Cocina o
Administrador; cada cambio queda en `historial_estado` con fecha y responsable.

### Pagos y entregas

```text
GET/POST                 /api/pagos
GET/PUT/PATCH/DELETE     /api/pagos/{id}
PATCH                    /api/pagos/{id}/estado

GET/POST                 /api/entregas
GET/PUT/PATCH/DELETE     /api/entregas/{id}
PATCH                    /api/entregas/{id}/estado
```

Solo se admite un pago por pedido y su valor debe coincidir con el total calculado.
Un pago finalizado se conserva para auditoría. Una entrega solo pertenece a un
pedido `DOMICILIO`, se asigna cuando el pedido está `LISTO` y sigue el flujo
`ASIGNADA -> RECOGIDA -> EN_CAMINO -> ENTREGADA`.

## Postman

La colección principal tiene exactamente 15 carpetas de primer nivel. Importa:

```text
postman/PoliRestaurante-15-Funcionalidades.postman_collection.json
postman/PoliRestaurante-local.postman_environment.json
```

Selecciona el ambiente `PoliRestaurante local`, abre la colección
`PoliRestaurante — 15 Funcionalidades` y usa **Run collection** respetando el orden
guardado. Los scripts generan nombres, mesas e identificadores dinámicos; no debes
escribir IDs manuales. La primera carpeta comprueba Flask/PostgreSQL y selecciona
una categoría activa existente para Productos.

Antes del Runner escribe localmente la contraseña de las cuentas de demostración
en la variable de ambiente Postman `demoPassword`. Déjala vacía en los archivos
del repositorio. La colección inicia una sesión administrativa, guarda el token
CSRF y restablece esa sesión después de las pruebas de credenciales inválidas o de
usuarios inactivos.

Las colecciones originales se conservan como respaldo y por autoría:

```text
postman/PoliRestaurante-Yina.postman_collection.json
postman/PoliRestaurante-Mesas.postman_collection.json
postman/PoliRestaurante-Productos.postman_collection.json
postman/PoliRestaurante-Pedidos.postman_collection.json
```

No importes esas cuatro colecciones de respaldo para la demostración de las 15,
porque aparecerían como colecciones adicionales y dificultarían el conteo. No han
sido eliminadas ni sobrescritas.

### Postman y los archivos YAML del espacio de trabajo

La colección principal ya está materializada en YAML dentro de
`postman/postman/collections/PoliRestaurante — 15 Funcionalidades/`, con sus 15
carpetas y 109 solicitudes. El ambiente YAML `PoliRestaurante local` también está
sincronizado con todas las variables dinámicas.

Las consultas de Categorías, Productos, Mesas, Usuarios, Pedidos, Pagos y
Entregas localizan los registros `[DEMO]` por nombre, login, número u observación
y guardan sus IDs en el ambiente. Los CRUD del Runner continúan usando variables
temporales diferentes, por lo que no desactivan ni modifican los datos base demo.

Si Postman tiene vinculada la carpeta `postman`, **no vuelvas a importar el JSON**:
abre directamente la colección YAML y selecciona `PoliRestaurante local`. El JSON
queda como respaldo portátil para otra computadora o espacio de trabajo.

Solo si la carpeta local no está vinculada, importa una vez los dos JSON indicados
arriba. Si ya existe una copia importada con el mismo nombre, conserva una sola en
la aplicación para evitar duplicados; no es necesario borrar ningún archivo del
proyecto.

Si usas las colecciones de respaldo por separado, respeta este orden manual:

1. En Yina, ejecuta Salud y crea los usuarios MESERO, COCINA, CLIENTE y
   DOMICILIARIO; las pruebas guardan sus IDs.
2. En Mesas, ejecuta POST, GET y PUT, pero conserva la mesa `LIBRE` hasta terminar
   los pedidos.
3. En Productos, verifica la categoría y ejecuta POST, GET y PUT; conserva el
   producto activo y disponible hasta terminar los pedidos.
4. Ejecuta Pedidos en orden. La colección reutiliza `mesaId`, `productId` y los IDs
   de usuario, calcula los totales y prueba HTTP 200, 201, 400, 403, 404, 409 y 422.
5. Para Pagos, usa el identificador y total guardados por Pedidos.
6. Al final puedes ejecutar la desactivación de Producto y el cambio de Mesa a
   `FUERA_DE_SERVICIO` para demostrar esas operaciones administrativas.

No hay IDs fijos de categorías, productos, mesas, usuarios o pedidos en la
colección principal. `productCategoryId` se obtiene de la lista real de categorías
activas y las demás variables se guardan al ejecutar cada solicitud.

## Pruebas

Pruebas automatizadas aisladas:

```powershell
.\.venv\Scripts\python.exe -m unittest discover -s tests -v
```

Prueba real de las 15 funcionalidades con Driver. Usa SQL parametrizado dentro de
una transacción y siempre ejecuta `rollback`:

```powershell
.\.venv\Scripts\python.exe -m tests.driver_postgresql_smoke
```

Prueba HTTP/ORM real del flujo central de pedidos. Crea datos temporales con sufijo
aleatorio y elimina exclusivamente esos registros al terminar:

```powershell
.\.venv\Scripts\python.exe -m tests.pedido_postgresql_smoke
```

Prueba independiente del CRUD de Productos con una categoría existente:

```powershell
.\.venv\Scripts\python.exe -m tests.productos_postgresql_smoke
```

Comprobación de solo lectura de la carga demo mediante ORM y REST:

```powershell
$env:POLIRESTAURANTE_DEMO_PASSWORD = "LA_MISMA_CLAVE_USADA_EN_LA_CARGA"
.\.venv\Scripts\python.exe -m tests.datos_demo_postgresql
Remove-Item Env:\POLIRESTAURANTE_DEMO_PASSWORD
```

Verificación final realizada el 14 de noviembre de 2026:

- 64 de 64 pruebas Python unitarias y de integración aisladas aprobadas.
- 7 de 7 pruebas del frontend JavaScript aprobadas y todos los módulos superaron
  la comprobación de sintaxis de Node.js.
- 11 de 11 tablas oficiales, claves foráneas y trigger de total verificados.
- 15 de 15 funcionalidades Driver aprobadas con `psycopg`; la transacción se
  revirtió al terminar.
- Flujo HTTP/ORM real de pedidos en salón y domicilio aprobado contra PostgreSQL;
  sus datos temporales fueron limpiados.
- CRUD HTTP real de Productos aprobado con una categoría existente y activa.
- Colección principal validada con 15 carpetas, 109 solicitudes, 76 operaciones
  protegidas con CSRF, variables dinámicas y 120 scripts Postman.
- Interfaz revisada en vistas de escritorio y móvil mediante un perfil aislado de
  Chrome: inicio, panel administrativo y Categorías cargaron datos reales.
- La ejecución visual del Runner de Postman no se marca como aprobada: debe hacerse
  manualmente después de importar la colección en la aplicación.

## Archivos principales

```text
app.py                                  aplicación Flask común
security.py                             sesión, CSRF, permisos y propiedad
extensions.py                           instancia compartida de SQLAlchemy
models.py                               modelos ORM compartidos y de Yina
producto.py / main.py                   Producto y su blueprint
mesas.py / api_mesas.py                 Mesa y su blueprint
routes/pedidos.py                       pedidos, detalle, Cocina e historial
routes/pagos.py / routes/entregas.py    pagos y entregas
order_rules.py                          transiciones y roles permitidos
consola_driver.py                       Driver psycopg directo
consola_orm.py / consola.py             consola ORM y selector
functionalities.py                      nombres canónicos de las 15 funciones
migrations/                             migraciones seguras e idempotentes
postman/                                ambiente y colecciones
frontend/                               interfaz MVC HTML/CSS/JS y pruebas
scripts/generar_coleccion_postman.py    genera la colección principal
scripts/cargar_datos_demo.py            carga ficticia, transaccional e idempotente
tests/                                  pruebas unitarias y smoke PostgreSQL
```
