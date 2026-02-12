/**
 * LH Connect - Sistema de Gestión de Roles
 * Manejo de vistas por rol y permisos
 */

class RoleManager {
    constructor() {
        this.roleSelector = document.getElementById('role-selector');
        this.roleAvatar = document.getElementById('role-avatar');
        this.roleName = document.getElementById('role-name');
        this.roleDescription = document.getElementById('role-description');
        this.currentRoleBadge = document.getElementById('current-role-badge');
        this.navMenu = document.getElementById('nav-menu');
        
        // Configuración de roles
        this.roles = {
            general: {
                name: 'Vista General',
                description: 'Acceso completo',
                avatar: 'LH',
                color: '#2563eb',
                //  Agregar 'registro-clientes' para que no “desaparezca” por permisos
                views: ['dashboard', 'inventario', 'registro-clientes', 'clientes'],
                defaultView: 'dashboard'
            },
            marketing: {
                name: 'Marketing',
                description: 'Análisis y Campañas',
                avatar: 'MK',
                color: '#9333ea',
                views: ['marketing'],
                defaultView: 'marketing'
            },
            bodega: {
                name: 'Bodega',
                description: 'Logística e Inventario',
                avatar: 'BD',
                color: '#ea580c',
                views: ['bodega'],
                defaultView: 'bodega'
            },
            gerencia: {
                name: 'Gerencia',
                description: 'Panel Ejecutivo',
                avatar: 'GR',
                color: '#0284c7',
                views: ['gerencia'],
                defaultView: 'gerencia'
            }
        };

        // Vista actual
        this.currentRole = 'general';
        
        // Gráficos Chart.js
        this.charts = {};

        this.init();
    }

    init() {
        // Event listener para cambio de rol
        if (this.roleSelector) {
            this.roleSelector.addEventListener('change', (e) => {
                this.changeRole(e.target.value);
            });
        }

        // Escuchar cambios de vista desde navigation.js
        document.addEventListener('viewChanged', (e) => {
            this.handleViewChange(e.detail.view);
        });

        // Restaurar rol guardado
        this.restoreRole();

        // Inicializar gráficos después de un breve delay para asegurar que el DOM esté listo
        setTimeout(() => {
            this.initCharts();
        }, 100);
    }

    /**
     * Cambiar de rol
     * @param {string} roleId - ID del rol a activar
     */
    changeRole(roleId) {
        if (!this.roles[roleId]) {
            console.error(`Rol "${roleId}" no encontrado`);
            return;
        }

        const role = this.roles[roleId];
        this.currentRole = roleId;

        // Actualizar UI del rol
        this.updateRoleUI(role);

        // Filtrar menú de navegación según permisos del rol
        this.filterNavigation(role.views);

        // ✅ NO pisar la vista actual si ya está permitida
        if (window.navigationManager) {
            const currentView =
                (typeof window.navigationManager.getCurrentView === 'function'
                    ? window.navigationManager.getCurrentView()
                    : role.defaultView);

            const nextView = role.views.includes(currentView) ? currentView : role.defaultView;
            window.navigationManager.switchView(nextView);
        }

        // Guardar rol actual
        this.saveCurrentRole(roleId);

        // Actualizar gráficos si es necesario
        this.updateChartsForRole(roleId);

        // Emitir evento personalizado
        this.emitRoleChange(roleId);
    }

    /**
     * Actualizar UI del rol seleccionado
     * @param {object} role - Configuración del rol
     */
    updateRoleUI(role) {
        // Actualizar avatar
        if (this.roleAvatar) {
            this.roleAvatar.textContent = role.avatar;
            this.roleAvatar.style.backgroundColor = role.color;
        }

        // Actualizar nombre y descripción
        if (this.roleName) {
            this.roleName.textContent = role.name;
        }
        if (this.roleDescription) {
            this.roleDescription.textContent = role.description;
        }

        // Actualizar badge en header
        if (this.currentRoleBadge) {
            this.currentRoleBadge.textContent = role.name;
        }
    }

    /**
     * Filtrar navegación según vistas permitidas
     * @param {Array} allowedViews - Array de vistas permitidas
     */
    filterNavigation(allowedViews) {
        const navItems = document.querySelectorAll('.nav-item');
        
        navItems.forEach(item => {
            const viewName = item.dataset.view;
            const listItem = item.parentElement;
            
            if (allowedViews.includes(viewName)) {
                listItem.style.display = 'block';
            } else {
                listItem.style.display = 'none';
            }
        });
    }

    /**
     * Manejar cambio de vista
     * @param {string} viewName - Nombre de la vista
     */
    handleViewChange(viewName) {
        // Verificar si la vista está permitida para el rol actual
        const currentRoleConfig = this.roles[this.currentRole];
        
        if (!currentRoleConfig.views.includes(viewName)) {
            console.warn(`Vista "${viewName}" no permitida para rol "${this.currentRole}"`);
        }
    }

    /**
     * Guardar rol actual en localStorage
     * @param {string} roleId - ID del rol
     */
    saveCurrentRole(roleId) {
        try {
            localStorage.setItem('lh_connect_current_role', roleId);
        } catch (error) {
            console.warn('No se pudo guardar el rol en localStorage:', error);
        }
    }

    /**
     * Restaurar rol guardado
     */
    restoreRole() {
        try {
            const savedRole = localStorage.getItem('lh_connect_current_role');
            if (savedRole && this.roles[savedRole]) {
                this.roleSelector.value = savedRole;
                this.changeRole(savedRole);
            } else {
                this.changeRole('general');
            }
        } catch (error) {
            console.warn('No se pudo restaurar el rol:', error);
            this.changeRole('general');
        }
    }

    /**
     * Emitir evento de cambio de rol
     * @param {string} roleId - ID del rol
     */
    emitRoleChange(roleId) {
        const event = new CustomEvent('roleChanged', {
            detail: { 
                role: roleId,
                config: this.roles[roleId]
            }
        });
        document.dispatchEvent(event);
    }

    /**
     * Obtener rol actual
     * @returns {string} ID del rol actual
     */
    getCurrentRole() {
        return this.currentRole;
    }

    /**
     * Inicializar gráficos con Chart.js
     */
    initCharts() {
        // Verificar que Chart.js esté disponible
        if (typeof Chart === 'undefined') {
            console.warn('Chart.js no está disponible');
            return;
        }

        // Configuración común para todos los gráficos
        Chart.defaults.font.family = "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
        Chart.defaults.color = '#64748b';

        // Gráficos de Marketing
        this.initMarketingCharts();

        // Gráficos de Bodega
        this.initBodegaCharts();

        // Gráficos de Gerencia
        this.initGerenciaCharts();
    }

    /**
     * Inicializar gráficos de Marketing
     */
    initMarketingCharts() {
        // Gráfico de Conversión
        const conversionCanvas = document.getElementById('chart-conversion');
        if (conversionCanvas) {
            const ctx = conversionCanvas.getContext('2d');
            this.charts.conversion = new Chart(ctx, {
                type: 'line',
                data: {
                    labels: ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun'],
                    datasets: [{
                        label: 'Tasa de Conversión (%)',
                        data: [2.3, 2.8, 3.1, 2.9, 3.5, 3.8],
                        borderColor: '#9333ea',
                        backgroundColor: 'rgba(147, 51, 234, 0.1)',
                        tension: 0.4,
                        fill: true
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: { display: false }
                    },
                    scales: {
                        y: { beginAtZero: true }
                    }
                }
            });
        }

        // Gráfico de Segmentación
        const segmentationCanvas = document.getElementById('chart-segmentation');
        if (segmentationCanvas) {
            const ctx = segmentationCanvas.getContext('2d');
            this.charts.segmentation = new Chart(ctx, {
                type: 'doughnut',
                data: {
                    labels: ['Premium', 'Estándar', 'Básico', 'Nuevos'],
                    datasets: [{
                        data: [25, 40, 20, 15],
                        backgroundColor: ['#9333ea', '#3b82f6', '#10b981', '#f59e0b']
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false
                }
            });
        }

        // Gráfico de Productos Top
        const topProductsCanvas = document.getElementById('chart-top-products');
        if (topProductsCanvas) {
            const ctx = topProductsCanvas.getContext('2d');
            this.charts.topProducts = new Chart(ctx, {
                type: 'bar',
                data: {
                    labels: ['Silla de Ruedas', 'Muletas', 'Cama Clínica', 'Andador', 'Colchón'],
                    datasets: [{
                        label: 'Unidades Vendidas',
                        data: [45, 38, 32, 28, 25],
                        backgroundColor: '#ec4899'
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: { display: false }
                    }
                }
            });
        }

        // Gráfico de Ciudades
        const citiesCanvas = document.getElementById('chart-cities');
        if (citiesCanvas) {
            const ctx = citiesCanvas.getContext('2d');
            this.charts.cities = new Chart(ctx, {
                type: 'bar',
                data: {
                    labels: ['Bogotá', 'Medellín', 'Cali', 'Barranquilla', 'Cartagena'],
                    datasets: [{
                        label: 'Ventas por Ciudad',
                        data: [150, 120, 95, 80, 65],
                        backgroundColor: '#8b5cf6',
                        borderRadius: 8
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    indexAxis: 'y',
                    plugins: {
                        legend: { display: false }
                    }
                }
            });
        }
    }

    /**
     * Inicializar gráficos de Bodega
     */
    initBodegaCharts() {
        const inventoryCanvas = document.getElementById('chart-inventory');
        if (inventoryCanvas) {
            const ctx = inventoryCanvas.getContext('2d');
            this.charts.inventory = new Chart(ctx, {
                type: 'doughnut',
                data: {
                    labels: ['Stock Normal', 'Stock Bajo', 'Stock Crítico'],
                    datasets: [{
                        data: [70, 20, 10],
                        backgroundColor: ['#10b981', '#f59e0b', '#ef4444']
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: {
                            position: 'bottom'
                        }
                    }
                }
            });
        }
    }

    /**
     * Inicializar gráficos de Gerencia
     */
    initGerenciaCharts() {
        // Gráfico de Evolución de Ventas
        const salesEvolutionCanvas = document.getElementById('chart-sales-evolution');
        if (salesEvolutionCanvas) {
            const ctx = salesEvolutionCanvas.getContext('2d');
            this.charts.salesEvolution = new Chart(ctx, {
                type: 'line',
                data: {
                    labels: ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun'],
                    datasets: [{
                        label: 'Ventas 2026',
                        data: [45000, 52000, 48000, 61000, 58000, 65000],
                        borderColor: '#0284c7',
                        backgroundColor: 'rgba(2, 132, 199, 0.1)',
                        tension: 0.4,
                        fill: true
                    }, {
                        label: 'Ventas 2025',
                        data: [38000, 41000, 45000, 47000, 50000, 52000],
                        borderColor: '#94a3b8',
                        backgroundColor: 'rgba(148, 163, 184, 0.1)',
                        tension: 0.4,
                        fill: true
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: {
                            position: 'top'
                        }
                    }
                }
            });
        }

        // Gráfico de Cumplimiento de Objetivos
        const goalsCanvas = document.getElementById('chart-goals');
        if (goalsCanvas) {
            const ctx = goalsCanvas.getContext('2d');
            this.charts.goals = new Chart(ctx, {
                type: 'bar',
                data: {
                    labels: ['Ventas', 'Nuevos Clientes', 'Retención', 'Margen'],
                    datasets: [{
                        label: 'Alcanzado',
                        data: [85, 92, 78, 88],
                        backgroundColor: '#10b981'
                    }, {
                        label: 'Objetivo',
                        data: [100, 100, 100, 100],
                        backgroundColor: '#e5e7eb'
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: {
                            position: 'top'
                        }
                    },
                    scales: {
                        y: {
                            beginAtZero: true,
                            max: 100
                        }
                    }
                }
            });
        }
    }

    /**
     * Actualizar gráficos según el rol activo
     * @param {string} roleId - ID del rol
     */
    updateChartsForRole(roleId) {
        // Aquí puedes actualizar datos específicos según el rol
        // Por ahora, solo recargamos los gráficos si es necesario
        console.log(`Gráficos actualizados para rol: ${roleId}`);
    }

    /**
     * Destruir todos los gráficos
     */
    destroyCharts() {
        Object.keys(this.charts).forEach(chartKey => {
            if (this.charts[chartKey]) {
                this.charts[chartKey].destroy();
            }
        });
        this.charts = {};
    }
}

// Inicializar el sistema de roles cuando el DOM esté listo
document.addEventListener('DOMContentLoaded', () => {
    window.roleManager = new RoleManager();
});

// Exportar para uso en otros módulos
if (typeof module !== 'undefined' && module.exports) {
    module.exports = RoleManager;
}
