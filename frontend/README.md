# Frontend de PoliRestaurante

Interfaz web servida por la misma aplicación Flask del proyecto. No requiere un
servidor de desarrollo separado ni instala dependencias JavaScript para ejecutarse.

## Ejecución

Desde la raíz del repositorio:

```powershell
.\.venv\Scripts\python.exe -m flask --app app run --debug
```

Abre `http://127.0.0.1:5000/`. La interfaz y la API comparten origen, cookie de
sesión y protección CSRF.

## Arquitectura

- `index.html`: punto de entrada accesible y contenedores de la aplicación.
- `css/`: variables oficiales, composición, componentes, formularios, tablas,
  espejo cinematográfico y animaciones.
- `js/modelos/`: estado y acceso a datos de los módulos.
- `js/vistas/`: renderizado del shell, formularios, tablas, tarjetas y línea de
  tiempo.
- `js/controladores/`: autenticación, panel y coordinación de las 15 funciones.
- `js/servicios/`: cliente HTTP, sesión y servicios de restaurante.
- `js/utilidades/`: DOM seguro y formateadores.
- `tests/`: comprobaciones de configuración y prueba visual opcional con Chrome.

El catálogo `js/config.js` mantiene el mismo número y nombre de las 15
funcionalidades que Driver, ORM y Postman. El menú se filtra por el rol devuelto
por la sesión: Administrador, Mesero, Cocina, Cliente o Domiciliario.

## Seguridad

- La API exige una sesión iniciada y aplica permisos en el servidor.
- Las operaciones de escritura envían `X-CSRF-Token`.
- Las contraseñas nunca se guardan en el navegador ni se devuelven por la API.
- Los clientes, meseros y domiciliarios solo acceden a sus pedidos o entregas.
- El frontend no sustituye las validaciones de Flask y PostgreSQL.

En un entorno distinto a desarrollo configura `SECRET_KEY` con un valor estable y
secreto. Al publicar con HTTPS activa `SESSION_COOKIE_SECURE=true`.

## Logo oficial

La aplicación utiliza el archivo original ubicado en:

```text
frontend/assets/logo/polirestaurante-logo.png
```

La imagen conserva su proporción y no se recorta ni se redibuja. Si el recurso no
pudiera cargarse, la interfaz muestra un rótulo tipográfico de respaldo.

## Pruebas

```powershell
cd frontend
npm test
```

La prueba visual `tests/e2e-browser.mjs` es opcional. Requiere Flask activo, Chrome
y las variables locales `POLIRESTAURANTE_E2E_USER` y
`POLIRESTAURANTE_E2E_PASSWORD`; nunca guardes esa contraseña en el repositorio.

