# LH Connect - Centro de Inteligencia Operativa

MVP de aplicación web para Líneas Hospitalarias que centraliza datos, automatiza procesos y visualiza KPIs para la toma de decisiones estratégicas.

## 🏗️ Estructura del Proyecto

```
LH-Connect/
├── html/
│   └── index.html          # Página principal
├── js/
│   ├── navigation.js       # Sistema de navegación entre vistas
│   └── roles.js           # Gestión de roles y permisos
├── css/
│   └── styles.css         # Estilos personalizados
└── README.md              # Este archivo
```

## 🚀 Características Principales

### Sistema de Roles
La aplicación cuenta con 4 modos de vista diferentes:

- **Vista General**: Acceso completo al dashboard principal, inventario y clientes
- **Marketing**: Análisis de campañas, conversión y segmentación de clientes
- **Bodega**: Control de inventario, alertas de stock crítico y logística
- **Gerencia**: Panel ejecutivo con KPIs estratégicos y cumplimiento SAGRILAFT

### Módulos Implementados

#### 📊 Dashboard General
- Tarjetas de métricas (Ventas, Clientes, Inventario, Alertas)
- Placeholders para gráficos de ventas y productos más vendidos
- Vista general del sistema

#### 📈 Vista Marketing
- Métricas de conversión, ROI y engagement
- Gráficos de conversión mensual (Chart.js)
- Segmentación de clientes
- Análisis de productos estrella
- Ventas por ciudad

#### 📦 Vista Bodega
- Alertas de stock crítico
- Métricas de inventario (Stock total, bajo, activos, rotación)
- Tabla de inventario crítico
- Gráfico de distribución de inventario

#### 💼 Vista Gerencia
- KPIs ejecutivos (Ingresos, margen neto, clientes activos)
- Cumplimiento SAGRILAFT
- Evolución de ventas comparativa
- Cumplimiento de objetivos
- Monitoreo de niveles de riesgo

## 🛠️ Tecnologías Utilizadas

- **HTML5**: Estructura semántica
- **CSS3**: Estilos personalizados + TailwindCSS (CDN)
- **JavaScript ES6+**: Lógica modular y orientada a objetos
- **Chart.js**: Visualización de datos y gráficos
- **LocalStorage**: Persistencia de preferencias (rol y vista)

## 📦 Instalación y Uso

### Opción 1: Uso Directo
1. Clona o descarga este repositorio
2. Abre el archivo `html/index.html` en tu navegador
3. ¡Listo! No requiere servidor ni dependencias adicionales

### Opción 2: Servidor Local (Recomendado)
```bash
# Usando Python 3
cd LH-Connect
python -m http.server 8000

# O usando Node.js (si tienes http-server instalado)
npx http-server -p 8000

# Luego abre en el navegador:
# http://localhost:8000/html/index.html
```

### Opción 3: Servidor con guardado en `data/usuarios.db`
Para registrar clientes y escribir en la base de datos `data/usuarios.db`, usa el servidor API incluido:

```bash
cd LH-Connect
python server.py

# Luego abre:
# http://localhost:8755/html/index.html
```

Con `python -m http.server` el formulario funciona, pero el guardado persistente en archivo no está disponible (solo fallback local).

## 🎯 Cómo Usar el Sistema de Roles

1. **Seleccionar Rol**: Usa el selector "MODO DE VISTA" en el sidebar
2. **Navegación**: El menú se filtrará automáticamente según el rol seleccionado
3. **Vistas Específicas**: Cada rol muestra contenido relevante para su área
4. **Persistencia**: El rol seleccionado se guarda automáticamente

### Permisos por Rol

| Rol | Vistas Disponibles |
|-----|-------------------|
| General | Dashboard, Inventario, Registro de Clientes, Clientes |
| Marketing | Vista Marketing |
| Bodega | Vista Bodega |
| Gerencia | Vista Gerencia |

## 🧩 Arquitectura del Código

### navigation.js
**Clase**: `NavigationManager`

Responsabilidades:
- Controlar el sistema de navegación entre vistas
- Manejar el sidebar responsivo
- Persistir la vista actual en localStorage
- Emitir eventos de cambio de vista

Métodos principales:
- `switchView(viewName)`: Cambia entre vistas
- `toggleSidebar()`: Controla el sidebar en móviles
- `restoreView()`: Restaura la última vista visitada

### roles.js
**Clase**: `RoleManager`

Responsabilidades:
- Gestionar los roles y sus permisos
- Filtrar navegación según el rol activo
- Inicializar y controlar gráficos Chart.js
- Persistir el rol actual en localStorage

Métodos principales:
- `changeRole(roleId)`: Cambia el rol activo
- `filterNavigation(allowedViews)`: Filtra el menú según permisos
- `initCharts()`: Inicializa todos los gráficos
- `updateChartsForRole(roleId)`: Actualiza datos de gráficos por rol

### styles.css
Contiene:
- Estilos personalizados para navegación
- Animaciones y transiciones
- Diseño responsivo
- Temas y estados visuales

## 📱 Diseño Responsivo

La aplicación está optimizada para:
- **Desktop**: Layout completo con sidebar fijo
- **Tablet**: Sidebar colapsable
- **Mobile**: Menú hamburguesa y diseño adaptable

## 🔄 Próximas Características

### Fase 2: Integración de Datos
- [ ] Carga masiva de archivos Excel (.xlsx, .csv)
- [ ] Validación automática de datos (Data Cleaning)
- [ ] ETL ligero con SheetJS o Python
- [ ] Conexión a base de datos (SQL Server)

### Fase 3: Módulos Avanzados
- [ ] Módulo de Recomendación Médica (IA)
- [ ] Sistema completo de clientes con SAGRILAFT
- [ ] Alertas automáticas por email/notificaciones
- [ ] Exportación de reportes en PDF

### Fase 4: Backend
- [ ] API REST con Node.js o Python (Flask/FastAPI)
- [ ] Autenticación de usuarios
- [ ] Roles con permisos reales
- [ ] Base de datos relacional

## 🎨 Personalización

### Cambiar Colores
Edita la configuración de Tailwind en `html/index.html`:
```javascript
tailwind.config = {
    theme: {
        extend: {
            colors: {
                primary: '#2563eb',    // Color principal
                sidebar: '#1e293b',    // Color del sidebar
                // ...más colores
            }
        }
    }
}
```

### Agregar Nuevos Roles
En `js/roles.js`, agrega un nuevo rol en el objeto `this.roles`:
```javascript
nuevoRol: {
    name: 'Nombre del Rol',
    description: 'Descripción',
    avatar: 'NR',
    color: '#hexcolor',
    views: ['vista1', 'vista2'],
    defaultView: 'vista1'
}
```

## 📊 Datos de Demostración

Actualmente los gráficos usan datos de ejemplo (mock data) para demostración. En la Fase 2, estos se conectarán a fuentes de datos reales.

## 🤝 Contribución

Este es un proyecto MVP para portafolio. Sugerencias y mejoras son bienvenidas.

## 📄 Licencia

Proyecto educativo - Uso libre para aprendizaje y demostración de habilidades.

## 👤 Autor

**Analista de Datos - Líneas Hospitalarias**  
MVP desarrollado como demostración de habilidades en:
- Análisis de datos
- Automatización de procesos
- Visualización de KPIs
- Desarrollo web full-stack

---

**Versión**: 1.0.0  
**Fecha**: Febrero 2026  
**Estado**: MVP Funcional ✅
