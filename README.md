# LH Connect

Plataforma web para operación hospitalaria enfocada en visualización ejecutiva, gestión de inventario y gestión de clientes/pacientes.

## Tabla de contenido

- [Visión general](#visión-general)
- [Características](#características)
- [Arquitectura](#arquitectura)
- [Estructura del proyecto](#estructura-del-proyecto)
- [Requisitos](#requisitos)
- [Puesta en marcha](#puesta-en-marcha)
- [Base de datos y persistencia](#base-de-datos-y-persistencia)
- [API HTTP](#api-http)
- [Reglas de validación](#reglas-de-validación)
- [Dashboard y métricas](#dashboard-y-métricas)
- [Filtros, edición y eliminación](#filtros-edición-y-eliminación)
- [Flujo de importación CSV](#flujo-de-importación-csv)
- [Solución de problemas](#solución-de-problemas)
- [Roadmap](#roadmap)

## Visión general

LH Connect centraliza procesos clave para operación clínica:

- Control de inventario con importación masiva desde CSV.
- Registro y administración de clientes/pacientes.
- Dashboard operativo con KPIs y gráficas en tiempo real.
- Vistas por rol (General, Marketing, Bodega, Gerencia).

## Características

### Dashboard

- `Total Ventas` calculado desde inventario (`Current_Stock * Unit_Cost`).
- Si el total termina en `000`, se simplifica quitando esos 3 dígitos.
  - Ejemplo: `1.400.000.000` → `1.400.000`.
- `Inventario` muestra total de productos cargados.
- Gráficas:
  - `Ventas Mensuales` (agregado mensual de valor estimado de inventario).
  - `Productos Más Vendidos` (ranking por `Avg_Usage_Per_Day`).

### Inventario

- Importación CSV con validación de estructura y campos obligatorios.
- Filtros por fecha, tipo y búsqueda libre (Item ID, nombre, vendor).
- Edición y eliminación por fila (persistente en `inventario.db`).

### Clientes

- Registro individual con validaciones de negocio.
- Importación masiva CSV.
- Filtros por fecha de ingreso, tipo y búsqueda (nombre/NIT).
- Edición y eliminación por fila (persistente en `usuarios.db`).

## Arquitectura

### Frontend

- HTML + Tailwind CSS (CDN).
- JavaScript modular por dominio funcional.
- Chart.js para visualización de KPIs.

### Backend

- Python estándar (`http.server` + `sqlite3`).
- API REST-like simple para lectura/escritura.
- Persistencia en dos archivos SQLite separados por dominio.

## Estructura del proyecto

```text
LH-Connect/
├── css/
│   └── styles.css
├── data/
│   ├── inventario.db
│   └── usuarios.db
├── html/
│   └── index.html
├── js/
│   ├── inventario.js
│   ├── navigation.js
│   ├── registro-clientes.js
│   └── roles.js
├── server.py
└── README.md
```

## Requisitos

- Python 3.10+ (recomendado).
- Navegador moderno (Chrome, Edge, Firefox).

## Puesta en marcha

### Opción recomendada (con persistencia real)

```bash
cd LH-Connect
python server.py
```

Abrir en navegador:

```text
http://localhost:8755/html/index.html
```

### Opción estática (sin API)

```bash
cd LH-Connect
python -m http.server 8000
```

Abrir:

```text
http://localhost:8000/html/index.html
```

> Nota: en modo estático no hay persistencia SQLite para operaciones de API.

## Base de datos y persistencia

### `data/inventario.db`

Tabla: `inventario`

Campos principales:

- `fecha`, `item_id`, `item_type`, `item_name`
- `current_stock`, `min_required`, `max_capacity`
- `unit_cost`, `avg_usage_per_day`, `restock_lead_time`
- `vendor_id`, `fecha_registro`

### `data/usuarios.db`

Tabla: `usuarios`

Campos principales:

- `fecha_ingreso`, `fecha_alta`
- `diagnostico_principal`, `procedimiento_realizado`
- `tipo_habitacion`, `dias_cama`
- `insumos_usados`, `equipo_usado`, `personal_necesario`
- `tipo_usuario`, `nombre_completo`, `email`, `nit_cedula`

## API HTTP

### Inventario

- `GET /api/inventario` → lista inventario
- `POST /api/inventario/import` → reemplazo masivo desde `records`
- `PUT /api/inventario/{id}` → editar registro
- `DELETE /api/inventario/{id}` → eliminar registro

### Usuarios

- `GET /api/usuarios` → lista usuarios
- `POST /api/usuarios` → crear usuario
- `POST /api/usuarios/import` → importación masiva
- `PUT /api/usuarios/{id}` → editar usuario
- `DELETE /api/usuarios/{id}` → eliminar usuario

## Reglas de validación

### Inventario

- `Date` en formato `YYYY-MM-DD`.
- Campos numéricos no negativos.
- Campos obligatorios no vacíos.

### Usuarios

- Email con formato válido.
- `Fecha_Ingreso < Fecha_Alta`.
- `Dias_Cama` entero, no negativo y no superior a diferencia de fechas.
- `NIT_Cedula` numérico (6-10 dígitos).
- Detección de duplicado por `Nombre_Completo + NIT_Cedula`.

## Dashboard y métricas

- `Total Ventas`: suma total de `Current_Stock * Unit_Cost`.
- Simplificación visual: si el resultado termina en `000`, se divide por `1000` para mostrar un valor abreviado sin esos tres ceros.
- `Ventas Mensuales`: agregado por mes (`YYYY-MM`).
- `Productos Más Vendidos`: top por `Avg_Usage_Per_Day`.

## Filtros, edición y eliminación

### Inventario

- Filtro desde/hasta por fecha.
- Filtro por tipo de item.
- Búsqueda por Item ID, nombre o vendor.
- Botones por fila: `Editar`, `Eliminar`.

### Clientes

- Filtro desde/hasta por fecha de ingreso.
- Filtro por tipo de usuario.
- Búsqueda por nombre o NIT/Cédula.
- Botones por fila: `Editar`, `Eliminar`.

## Flujo de importación CSV

### Inventario

Encabezados esperados:

```csv
Date,Item_ID,Item_Type,Item_Name,Current_Stock,Min_Required,Max_Capacity,Unit_Cost,Avg_Usage_Per_Day,Restock_Lead_Time,Vendor_ID
```

### Usuarios

El módulo de clientes valida estructura de CSV y transforma filas al payload de API.

## Solución de problemas

- Si ves errores de API (`No se pudo...`), verifica que `python server.py` esté corriendo en `8755`.
- Si `PUT/DELETE` responden `501`, hay otro servidor antiguo en el puerto; detén el proceso y relanza.
- Si no aparecen datos en gráficas, revisa que `inventario.db` tenga registros válidos.

## Roadmap

- Autenticación y autorización por usuario real.
- Exportación de reportes (PDF/Excel).
- Integración con fuentes de datos externas.
- Tests automatizados frontend/backend.
- Contenerización del proyecto.

---

Estado del proyecto: MVP funcional en evolución.
