/**
 * LH Connect - Inventario
 * Tabla, filtros, edición/eliminación e integración de dashboard.
 */

(function () {
    const REQUIRED_CSV_HEADERS = [
        'Date',
        'Item_ID',
        'Item_Type',
        'Item_Name',
        'Current_Stock',
        'Min_Required',
        'Max_Capacity',
        'Unit_Cost',
        'Avg_Usage_Per_Day',
        'Restock_Lead_Time',
        'Vendor_ID'
    ];

    const state = {
        allRecords: [],
        filteredRecords: [],
        charts: {
            dashboardSales: null,
            dashboardTopProducts: null
        }
    };

    function $(id) {
        return document.getElementById(id);
    }

    function escapeHtml(value) {
        return String(value ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function setInventarioStatus(kind, message) {
        const statusEl = $('inventario-status');
        if (!statusEl) return;

        if (!message) {
            statusEl.classList.add('hidden');
            statusEl.textContent = '';
            statusEl.classList.remove('border-red-200', 'bg-red-50', 'text-red-800');
            statusEl.classList.remove('border-green-200', 'bg-green-50', 'text-green-800');
            return;
        }

        statusEl.classList.remove('hidden');
        statusEl.classList.remove('border-red-200', 'bg-red-50', 'text-red-800');
        statusEl.classList.remove('border-green-200', 'bg-green-50', 'text-green-800');

        if (kind === 'error') {
            statusEl.classList.add('border-red-200', 'bg-red-50', 'text-red-800');
        } else {
            statusEl.classList.add('border-green-200', 'bg-green-50', 'text-green-800');
        }

        statusEl.textContent = message;
    }

    function setDashboardInventarioCount(count) {
        const el = $('dashboard-inventario-count');
        if (!el) return;
        const safeCount = Number.isFinite(count) ? count : 0;
        el.textContent = String(safeCount);
    }

    function formatNumberEs(value) {
        return Number(value || 0).toLocaleString('es-CO', {
            maximumFractionDigits: 0
        });
    }

    function setDashboardTotalVentas(records) {
        const el = $('dashboard-total-ventas');
        if (!el) return;

        const totalRaw = (Array.isArray(records) ? records : []).reduce((acc, item) => {
            const stock = Number(item.Current_Stock || 0);
            const unitCost = Number(item.Unit_Cost || 0);
            return acc + (Number.isFinite(stock) && Number.isFinite(unitCost) ? stock * unitCost : 0);
        }, 0);

        const rounded = Math.round(totalRaw);
        const simplified = rounded >= 1000 && rounded % 1000 === 0 ? Math.trunc(rounded / 1000) : rounded;
        el.textContent = `$${formatNumberEs(simplified)}`;
    }

    function renderInventarioRows(records) {
        const body = $('inventario-table-body');
        if (!body) return;

        if (!Array.isArray(records) || records.length === 0) {
            body.innerHTML = `
                <tr>
                    <td colspan="12" class="py-8 px-4 text-center text-gray-500">No hay registros de inventario.</td>
                </tr>
            `;
            return;
        }

        body.innerHTML = records
            .map((item) => {
                const unitCost = Number(item.Unit_Cost || 0);
                const unitCostText = Number.isFinite(unitCost)
                    ? unitCost.toLocaleString('es-CO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
                    : '0.00';

                return `
                    <tr class="border-b border-gray-100 align-top">
                        <td class="py-3 px-4 text-gray-700">${escapeHtml(item.Date)}</td>
                        <td class="py-3 px-4 text-gray-700">${escapeHtml(item.Item_ID)}</td>
                        <td class="py-3 px-4 text-gray-700">${escapeHtml(item.Item_Type)}</td>
                        <td class="py-3 px-4 text-gray-900 font-medium">${escapeHtml(item.Item_Name)}</td>
                        <td class="py-3 px-4 text-gray-700">${item.Current_Stock ?? 0}</td>
                        <td class="py-3 px-4 text-gray-700">${item.Min_Required ?? 0}</td>
                        <td class="py-3 px-4 text-gray-700">${item.Max_Capacity ?? 0}</td>
                        <td class="py-3 px-4 text-gray-700">$${unitCostText}</td>
                        <td class="py-3 px-4 text-gray-700">${item.Avg_Usage_Per_Day ?? 0}</td>
                        <td class="py-3 px-4 text-gray-700">${item.Restock_Lead_Time ?? 0}</td>
                        <td class="py-3 px-4 text-gray-700">${escapeHtml(item.Vendor_ID)}</td>
                        <td class="py-3 px-4 text-gray-700">
                            <div class="flex items-center gap-2">
                                <button type="button" class="inventario-edit-row px-3 py-1 text-xs rounded border border-gray-300 hover:bg-gray-50" data-id="${escapeHtml(item.ID)}">Editar</button>
                                <button type="button" class="inventario-delete-row px-3 py-1 text-xs rounded border border-red-300 text-red-700 hover:bg-red-50" data-id="${escapeHtml(item.ID)}">Eliminar</button>
                            </div>
                        </td>
                    </tr>
                `;
            })
            .join('');
    }

    function readFilters() {
        return {
            from: $('inventario-filter-from')?.value || '',
            to: $('inventario-filter-to')?.value || '',
            type: ($('inventario-filter-type')?.value || '').trim().toLowerCase(),
            search: ($('inventario-filter-search')?.value || '').trim().toLowerCase()
        };
    }

    function applyFiltersAndRender() {
        const filters = readFilters();
        state.filteredRecords = state.allRecords.filter((item) => {
            const dateValue = String(item.Date || '').trim();
            const typeValue = String(item.Item_Type || '').trim().toLowerCase();
            const searchTarget = [item.Item_ID, item.Item_Name, item.Vendor_ID]
                .map((v) => String(v || '').toLowerCase())
                .join(' ');

            const matchesFrom = !filters.from || (dateValue && dateValue >= filters.from);
            const matchesTo = !filters.to || (dateValue && dateValue <= filters.to);
            const matchesType = !filters.type || typeValue === filters.type;
            const matchesSearch = !filters.search || searchTarget.includes(filters.search);

            return matchesFrom && matchesTo && matchesType && matchesSearch;
        });

        renderInventarioRows(state.filteredRecords);
        renderDashboardCharts(state.allRecords);
        setDashboardTotalVentas(state.allRecords);
    }

    function refreshTypeFilterOptions(records) {
        const select = $('inventario-filter-type');
        if (!select) return;

        const previous = select.value;
        const uniqueTypes = [...new Set(records.map((r) => String(r.Item_Type || '').trim()).filter(Boolean))].sort();
        select.innerHTML = '<option value="">Todos</option>' + uniqueTypes.map((type) => `<option value="${escapeHtml(type)}">${escapeHtml(type)}</option>`).join('');

        const stillExists = uniqueTypes.includes(previous);
        select.value = stillExists ? previous : '';
    }

    async function fetchInventory() {
        const response = await fetch('/api/inventario', {
            method: 'GET',
            headers: {
                'Content-Type': 'application/json'
            }
        });

        if (!response.ok) {
            throw new Error('No se pudo consultar el inventario.');
        }

        const payload = await response.json();
        return Array.isArray(payload?.records) ? payload.records : [];
    }

    async function updateInventoryRecord(id, payload) {
        const response = await fetch(`/api/inventario/${id}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(payload)
        });

        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
            throw new Error(data?.error || 'No se pudo actualizar el registro de inventario.');
        }
        return data;
    }

    async function deleteInventoryRecord(id) {
        const response = await fetch(`/api/inventario/${id}`, { method: 'DELETE' });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
            throw new Error(data?.error || 'No se pudo eliminar el registro de inventario.');
        }
        return data;
    }

    async function refreshInventoryTable() {
        const body = $('inventario-table-body');
        if (body) {
            body.innerHTML = `
                <tr>
                    <td colspan="12" class="py-8 px-4 text-center text-gray-500">Cargando inventario...</td>
                </tr>
            `;
        }

        try {
            const records = await fetchInventory();
            setInventarioStatus('', '');
            state.allRecords = records;
            refreshTypeFilterOptions(records);
            setDashboardInventarioCount(records.length);
            applyFiltersAndRender();
        } catch (error) {
            state.allRecords = [];
            state.filteredRecords = [];
            renderInventarioRows([]);
            setDashboardInventarioCount(0);
            renderDashboardCharts([]);
            setDashboardTotalVentas([]);
            setInventarioStatus('error', 'No se pudo actualizar inventario. Verifica que estés ejecutando: python server.py');
        }
    }

    function parseDelimitedLine(line, delimiter) {
        if (delimiter === '\t') {
            return line.split('\t').map((value) => value.trim());
        }

        const values = [];
        let current = '';
        let inQuotes = false;

        for (let index = 0; index < line.length; index += 1) {
            const char = line[index];

            if (char === '"') {
                const nextChar = line[index + 1];
                if (inQuotes && nextChar === '"') {
                    current += '"';
                    index += 1;
                } else {
                    inQuotes = !inQuotes;
                }
            } else if (char === delimiter && !inQuotes) {
                values.push(current.trim());
                current = '';
            } else {
                current += char;
            }
        }

        values.push(current.trim());
        return values;
    }

    function detectDelimiter(headerLine) {
        if (headerLine.includes('\t')) return '\t';
        return ',';
    }

    function ensureCsvHeaders(headerMap) {
        return REQUIRED_CSV_HEADERS.filter((name) => !(name in headerMap));
    }

    function normalizeInventoryRow(rowMap, rowNumber) {
        const record = {
            Date: String(rowMap.Date || '').trim(),
            Item_ID: String(rowMap.Item_ID || '').trim(),
            Item_Type: String(rowMap.Item_Type || '').trim(),
            Item_Name: String(rowMap.Item_Name || '').trim(),
            Current_Stock: String(rowMap.Current_Stock || '').trim(),
            Min_Required: String(rowMap.Min_Required || '').trim(),
            Max_Capacity: String(rowMap.Max_Capacity || '').trim(),
            Unit_Cost: String(rowMap.Unit_Cost || '').trim(),
            Avg_Usage_Per_Day: String(rowMap.Avg_Usage_Per_Day || '').trim(),
            Restock_Lead_Time: String(rowMap.Restock_Lead_Time || '').trim(),
            Vendor_ID: String(rowMap.Vendor_ID || '').trim()
        };

        const missing = REQUIRED_CSV_HEADERS.filter((field) => !String(record[field] || '').trim());
        if (missing.length > 0) {
            throw new Error(`Fila ${rowNumber}: faltan campos obligatorios (${missing.join(', ')}).`);
        }

        if (!/^\d{4}-\d{2}-\d{2}$/.test(record.Date)) {
            throw new Error(`Fila ${rowNumber}: Date debe estar en formato YYYY-MM-DD.`);
        }

        return record;
    }

    function parseCsvToRecords(csvText) {
        const lines = String(csvText || '')
            .split(/\r?\n/)
            .map((line) => line.trim())
            .filter((line) => line.length > 0);

        if (lines.length < 2) {
            throw new Error('El archivo CSV no tiene filas de datos.');
        }

        const delimiter = detectDelimiter(lines[0]);
        const headers = parseDelimitedLine(lines[0], delimiter);
        const headerMap = {};

        headers.forEach((header, index) => {
            headerMap[header] = index;
        });

        const missingHeaders = ensureCsvHeaders(headerMap);
        if (missingHeaders.length > 0) {
            throw new Error(`Faltan columnas obligatorias en CSV: ${missingHeaders.join(', ')}`);
        }

        const records = [];
        for (let lineIndex = 1; lineIndex < lines.length; lineIndex += 1) {
            const rowNumber = lineIndex + 1;
            const values = parseDelimitedLine(lines[lineIndex], delimiter);
            const rowMap = {};

            headers.forEach((header, index) => {
                rowMap[header] = values[index] || '';
            });

            records.push(normalizeInventoryRow(rowMap, rowNumber));
        }

        return records;
    }

    function readFileAsText(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result || ''));
            reader.onerror = () => reject(new Error('No se pudo leer el archivo CSV.'));
            reader.readAsText(file, 'utf-8');
        });
    }

    async function persistBulkInventory(records) {
        const response = await fetch('/api/inventario/import', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ records })
        });

        if (!response.ok) {
            let message = 'No se pudo importar el inventario.';
            try {
                const payload = await response.json();
                if (payload?.error) {
                    message = payload.error;
                }
            } catch (_) {
                // Respuesta no JSON
            }
            throw new Error(message);
        }

        return response.json();
    }

    function parseIsoDate(input) {
        if (!input) return null;
        const date = new Date(`${input}T00:00:00`);
        return Number.isNaN(date.getTime()) ? null : date;
    }

    function buildInventoryPayloadFromModal() {
        return {
            Date: ($('inventario-edit-date')?.value || '').trim(),
            Item_ID: ($('inventario-edit-item-id')?.value || '').trim(),
            Item_Type: ($('inventario-edit-item-type')?.value || '').trim(),
            Item_Name: ($('inventario-edit-item-name')?.value || '').trim(),
            Current_Stock: ($('inventario-edit-current-stock')?.value || '').trim(),
            Min_Required: ($('inventario-edit-min-required')?.value || '').trim(),
            Max_Capacity: ($('inventario-edit-max-capacity')?.value || '').trim(),
            Unit_Cost: ($('inventario-edit-unit-cost')?.value || '').trim(),
            Avg_Usage_Per_Day: ($('inventario-edit-avg-usage')?.value || '').trim(),
            Restock_Lead_Time: ($('inventario-edit-lead-time')?.value || '').trim(),
            Vendor_ID: ($('inventario-edit-vendor-id')?.value || '').trim()
        };
    }

    function validateInventoryEditPayload(payload) {
        const required = REQUIRED_CSV_HEADERS.filter((key) => !String(payload[key] || '').trim());
        if (required.length > 0) {
            return `Completa los campos obligatorios: ${required.join(', ')}`;
        }

        if (!/^\d{4}-\d{2}-\d{2}$/.test(payload.Date)) {
            return 'Date debe estar en formato YYYY-MM-DD.';
        }

        const numericFields = ['Current_Stock', 'Min_Required', 'Max_Capacity', 'Unit_Cost', 'Avg_Usage_Per_Day', 'Restock_Lead_Time'];
        const invalid = numericFields.find((field) => Number(payload[field]) < 0 || Number.isNaN(Number(payload[field])));
        if (invalid) {
            return `${invalid} debe ser numérico y no negativo.`;
        }

        return '';
    }

    function setEditError(message) {
        const el = $('inventario-edit-error');
        if (!el) return;
        if (!message) {
            el.classList.add('hidden');
            el.textContent = '';
            return;
        }
        el.textContent = message;
        el.classList.remove('hidden');
    }

    function openEditModal(record) {
        $('inventario-edit-id').value = record.ID || '';
        $('inventario-edit-date').value = record.Date || '';
        $('inventario-edit-item-id').value = record.Item_ID || '';
        $('inventario-edit-item-type').value = record.Item_Type || '';
        $('inventario-edit-item-name').value = record.Item_Name || '';
        $('inventario-edit-current-stock').value = String(record.Current_Stock ?? 0);
        $('inventario-edit-min-required').value = String(record.Min_Required ?? 0);
        $('inventario-edit-max-capacity').value = String(record.Max_Capacity ?? 0);
        $('inventario-edit-unit-cost').value = String(record.Unit_Cost ?? 0);
        $('inventario-edit-avg-usage').value = String(record.Avg_Usage_Per_Day ?? 0);
        $('inventario-edit-lead-time').value = String(record.Restock_Lead_Time ?? 0);
        $('inventario-edit-vendor-id').value = record.Vendor_ID || '';
        setEditError('');
        $('inventario-edit-modal')?.classList.remove('hidden');
    }

    function closeEditModal() {
        $('inventario-edit-modal')?.classList.add('hidden');
        setEditError('');
    }

    function getMonthKey(dateText) {
        const dateObj = parseIsoDate(dateText);
        if (!dateObj) return '';
        const month = String(dateObj.getMonth() + 1).padStart(2, '0');
        return `${dateObj.getFullYear()}-${month}`;
    }

    function renderDashboardCharts(records) {
        if (typeof Chart === 'undefined') return;

        const monthlyMap = new Map();
        records.forEach((item) => {
            const monthKey = getMonthKey(item.Date);
            if (!monthKey) return;
            const stock = Number(item.Current_Stock || 0);
            const unitCost = Number(item.Unit_Cost || 0);
            const estimatedValue = stock * unitCost;
            monthlyMap.set(monthKey, (monthlyMap.get(monthKey) || 0) + estimatedValue);
        });

        const monthlyEntries = [...monthlyMap.entries()].sort((a, b) => a[0].localeCompare(b[0]));
        const salesLabels = monthlyEntries.map(([month]) => month);
        const salesValues = monthlyEntries.map(([, value]) => Number(value.toFixed(2)));

        const byProduct = new Map();
        records.forEach((item) => {
            const key = String(item.Item_Name || 'Sin nombre').trim() || 'Sin nombre';
            const usage = Number(item.Avg_Usage_Per_Day || 0);
            byProduct.set(key, (byProduct.get(key) || 0) + usage);
        });
        const topProducts = [...byProduct.entries()]
            .sort((a, b) => b[1] - a[1])
            .slice(0, 7);

        const salesCanvas = $('chart-dashboard-sales');
        if (salesCanvas) {
            state.charts.dashboardSales?.destroy();
            state.charts.dashboardSales = new Chart(salesCanvas.getContext('2d'), {
                type: 'bar',
                data: {
                    labels: salesLabels,
                    datasets: [{
                        label: 'Valor de Inventario por Mes',
                        data: salesValues,
                        backgroundColor: '#3b82f6'
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: { legend: { display: false } }
                }
            });
        }

        const topProductsCanvas = $('chart-dashboard-top-products');
        if (topProductsCanvas) {
            state.charts.dashboardTopProducts?.destroy();
            state.charts.dashboardTopProducts = new Chart(topProductsCanvas.getContext('2d'), {
                type: 'bar',
                data: {
                    labels: topProducts.map(([name]) => name),
                    datasets: [{
                        label: 'Uso Promedio/Día',
                        data: topProducts.map(([, total]) => total),
                        backgroundColor: '#8b5cf6'
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    indexAxis: 'y',
                    plugins: { legend: { display: false } }
                }
            });
        }
    }

    function attachFilters() {
        ['inventario-filter-from', 'inventario-filter-to', 'inventario-filter-type'].forEach((id) => {
            const el = $(id);
            if (!el) return;
            el.addEventListener('change', applyFiltersAndRender);
        });

        const searchEl = $('inventario-filter-search');
        if (searchEl) {
            searchEl.addEventListener('input', applyFiltersAndRender);
        }
    }

    function attachRowActions() {
        const body = $('inventario-table-body');
        if (!body) return;

        body.addEventListener('click', async (event) => {
            const target = event.target;
            if (!(target instanceof HTMLElement)) return;

            const editBtn = target.closest('.inventario-edit-row');
            if (editBtn instanceof HTMLElement) {
                const record = state.filteredRecords.find((row) => String(row.ID) === String(editBtn.dataset.id || ''));
                if (record) {
                    openEditModal(record);
                }
                return;
            }

            const deleteBtn = target.closest('.inventario-delete-row');
            if (deleteBtn instanceof HTMLElement) {
                const id = deleteBtn.dataset.id;
                if (!id) return;

                const confirmed = window.confirm('¿Seguro que deseas eliminar este registro de inventario?');
                if (!confirmed) return;

                try {
                    await deleteInventoryRecord(id);
                    setInventarioStatus('success', 'Registro eliminado correctamente.');
                    await refreshInventoryTable();
                } catch (error) {
                    setInventarioStatus('error', error.message);
                }
            }
        });
    }

    function attachEditModal() {
        const cancelBtn = $('inventario-edit-cancel');
        const saveBtn = $('inventario-edit-save');
        const modal = $('inventario-edit-modal');

        cancelBtn?.addEventListener('click', closeEditModal);

        modal?.addEventListener('click', (event) => {
            if (event.target === modal) {
                closeEditModal();
            }
        });

        saveBtn?.addEventListener('click', async () => {
            const id = $('inventario-edit-id')?.value || '';
            if (!id) return;

            const payload = buildInventoryPayloadFromModal();
            const error = validateInventoryEditPayload(payload);
            if (error) {
                setEditError(error);
                return;
            }

            try {
                await updateInventoryRecord(id, payload);
                closeEditModal();
                setInventarioStatus('success', 'Registro actualizado correctamente.');
                await refreshInventoryTable();
            } catch (err) {
                setEditError(err.message || 'No se pudo guardar la edición.');
            }
        });
    }

    function attach() {
        const refreshBtn = $('inventario-refresh');
        const importBtn = $('inventario-import-btn');
        const importInput = $('inventario-import-file');

        refreshBtn?.addEventListener('click', () => {
            refreshInventoryTable();
        });

        if (importBtn && importInput) {
            importBtn.addEventListener('click', () => {
                importInput.value = '';
                importInput.click();
            });

            importInput.addEventListener('change', async (event) => {
                const file = event.target?.files?.[0];
                if (!file) return;

                try {
                    setInventarioStatus('', '');
                    const csvText = await readFileAsText(file);
                    const records = parseCsvToRecords(csvText);
                    const result = await persistBulkInventory(records);
                    await refreshInventoryTable();

                    const total = Number(result?.total_productos ?? records.length);
                    setInventarioStatus('success', `Inventario importado correctamente. Total productos: ${total}.`);
                } catch (error) {
                    setInventarioStatus('error', `No se pudo importar el archivo CSV: ${error.message}`);
                }
            });
        }

        attachFilters();
        attachRowActions();
        attachEditModal();

        document.addEventListener('viewChanged', (event) => {
            if (event?.detail?.view === 'inventario' || event?.detail?.view === 'dashboard') {
                refreshInventoryTable();
            }
        });

        refreshInventoryTable();
    }

    document.addEventListener('DOMContentLoaded', attach);
})();
