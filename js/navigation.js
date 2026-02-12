/**
 * LH Connect - Sistema de Navegación
 * Manejo de vistas y transiciones entre secciones
 */

class NavigationManager {
    constructor() {
        this.navItems = document.querySelectorAll('.nav-item');
        this.viewContainers = document.querySelectorAll('.view-container');
        this.pageTitle = document.getElementById('page-title');
        this.pageSubtitle = document.getElementById('page-subtitle');
        this.sidebar = document.getElementById('sidebar');
        this.toggleSidebarBtn = document.getElementById('toggle-sidebar-mobile');
        
        // Configuración de vistas
        this.viewConfig = {
            dashboard: {
                title: 'Dashboard 9:14',
                subtitle: 'Vista general del sistema'
            },
            inventario: {
                title: 'Inventario',
                subtitle: 'Gestión y control de productos'
            },
            'registro-clientes': {
                title: 'Registro de Clientes',
                subtitle: 'Ingreso de nuevos clientes al sistema'
            },
            clientes: {
                title: 'Clientes',
                subtitle: 'Administración de clientes y contactos'
            },
            marketing: {
                title: 'Marketing',
                subtitle: 'Análisis de campañas y conversión'
            },
            bodega: {
                title: 'Bodega',
                subtitle: 'Control de stock y logística'
            },
            gerencia: {
                title: 'Gerencia',
                subtitle: 'Panel ejecutivo y KPIs estratégicos'
            }
        };

        this.init();
    }

    init() {
        // Event listeners para navegación
        this.navItems.forEach(item => {
            item.addEventListener('click', (e) => {
                e.preventDefault();
                const viewName = item.dataset.view;
                this.switchView(viewName);
            });
        });

        // Sidebar responsivo
        if (this.toggleSidebarBtn) {
            this.toggleSidebarBtn.addEventListener('click', () => {
                this.toggleSidebar();
            });
        }

        // Cerrar sidebar en móvil al hacer clic en un enlace
        this.navItems.forEach(item => {
            item.addEventListener('click', () => {
                if (window.innerWidth < 1024) {
                    this.closeSidebar();
                }
            });
        });

        // Manejar redimensionamiento
        window.addEventListener('resize', () => {
            this.handleResize();
        });

        // Restaurar vista guardada
        this.restoreView();
    }

    /**
     * Cambiar entre vistas
     * @param {string} viewName - Nombre de la vista a mostrar
     */
    switchView(viewName) {
        // Actualizar navegación activa
        this.navItems.forEach(item => {
            item.classList.remove('active');
            if (item.dataset.view === viewName) {
                item.classList.add('active');
            }
        });

        // Mostrar/ocultar contenedores
        this.viewContainers.forEach(container => {
            container.classList.remove('active');
            if (container.id === `view-${viewName}`) {
                container.classList.add('active');
            }
        });

        // Actualizar título y subtítulo
        if (this.viewConfig[viewName]) {
            // COMENTA ESTAS DOS LÍNEAS CON //
            // this.pageTitle.textContent = this.viewConfig[viewName].title;
            // this.pageSubtitle.textContent = this.viewConfig[viewName].subtitle;
        }

        // Guardar vista actual
        this.saveCurrentView(viewName);

        // Emitir evento personalizado
        this.emitViewChange(viewName);
    }

    /**
     * Alternar sidebar en móviles
     */
    toggleSidebar() {
        if (this.sidebar) {
            this.sidebar.classList.toggle('show');
        }
    }

    /**
     * Cerrar sidebar
     */
    closeSidebar() {
        if (this.sidebar) {
            this.sidebar.classList.remove('show');
        }
    }

    /**
     * Manejar redimensionamiento de ventana
     */
    handleResize() {
        if (window.innerWidth >= 1024 && this.sidebar) {
            this.sidebar.classList.remove('show');
        }
    }

    /**
     * Guardar vista actual en localStorage
     * @param {string} viewName - Nombre de la vista
     */
    saveCurrentView(viewName) {
        try {
            localStorage.setItem('lh_connect_current_view', viewName);
        } catch (error) {
            console.warn('No se pudo guardar la vista en localStorage:', error);
        }
    }

    /**
     * Restaurar vista guardada
     */
    restoreView() {
        try {
            const savedView = localStorage.getItem('lh_connect_current_view');
            if (savedView && this.viewConfig[savedView]) {
                this.switchView(savedView);
            } else {
                this.switchView('dashboard');
            }
        } catch (error) {
            console.warn('No se pudo restaurar la vista:', error);
            this.switchView('dashboard');
        }
    }

    /**
     * Emitir evento de cambio de vista
     * @param {string} viewName - Nombre de la vista
     */
    emitViewChange(viewName) {
        const event = new CustomEvent('viewChanged', {
            detail: { view: viewName }
        });
        document.dispatchEvent(event);
    }

    /**
     * Obtener vista actual
     * @returns {string} Nombre de la vista actual
     */
    getCurrentView() {
        const activeNav = document.querySelector('.nav-item.active');
        return activeNav ? activeNav.dataset.view : 'dashboard';
    }
}

// Inicializar el sistema de navegación cuando el DOM esté listo
document.addEventListener('DOMContentLoaded', () => {
    window.navigationManager = new NavigationManager();
});

// Exportar para uso en otros módulos
if (typeof module !== 'undefined' && module.exports) {
    module.exports = NavigationManager;
}
