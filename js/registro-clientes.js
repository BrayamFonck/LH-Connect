/**
 * LH Connect - Registro de Clientes
 * Validaciones básicas y manejo del formulario.
 */

(function () {
    const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const REQUIRED_CSV_HEADERS = [
        'Patient_ID',
        'Admission_Date',
        'Discharge_Date',
        'Primary_Diagnosis',
        'Procedure_Performed',
        'Room_Type',
        'Bed_Days',
        'Supplies_Used',
        'Equipment_Used',
        'Staff_Needed',
        'User_Type'
    ];
    const STAFF_OPTIONS = [
        'Médico general',
        'médico especialista',
        'cirujano',
        'anestesiólogo',
        'enfermera jefe',
        'auxiliar de enfermería',
        'terapeuta físico',
        'bacteriólogo',
        'radiólogo',
        'farmacéutico',
        'auxiliar de farmacia',
        'camillero',
        'personal de apoyo clínico',
        'trabajador social',
        'nutricionista',
        'personal administrativo asistencial'
    ];

    const clientesState = {
        allRecords: [],
        filteredRecords: []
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

    function setFieldError(inputEl, errorEl, message) {
        if (!inputEl || !errorEl) return;

        if (message) {
            inputEl.classList.add('border-red-500');
            errorEl.textContent = message;
            errorEl.classList.remove('hidden');
        } else {
            inputEl.classList.remove('border-red-500');
            errorEl.textContent = '';
            errorEl.classList.add('hidden');
        }
    }

    function setRadioGroupError(errorEl, message) {
        if (!errorEl) return;

        if (message) {
            errorEl.textContent = message;
            errorEl.classList.remove('hidden');
        } else {
            errorEl.textContent = '';
            errorEl.classList.add('hidden');
        }
    }

    function parseDate(value) {
        if (!value) return null;
        const d = new Date(value + 'T00:00:00');
        return Number.isNaN(d.getTime()) ? null : d;
    }

    function getDiffDays(startDate, endDate) {
        const MS_PER_DAY = 24 * 60 * 60 * 1000;
        return Math.floor((endDate - startDate) / MS_PER_DAY);
    }

    function showAlert(kind, message) {
        const alertEl = $('registro-clientes-alert');
        if (!alertEl) return;

        alertEl.classList.remove('hidden');
        alertEl.classList.remove('border-red-200', 'bg-red-50', 'text-red-800');
        alertEl.classList.remove('border-green-200', 'bg-green-50', 'text-green-800');

        if (kind === 'error') {
            alertEl.classList.add('border-red-200', 'bg-red-50', 'text-red-800');
        } else {
            alertEl.classList.add('border-green-200', 'bg-green-50', 'text-green-800');
        }

        alertEl.textContent = message;
    }

    function hideAlert() {
        const alertEl = $('registro-clientes-alert');
        if (!alertEl) return;
        alertEl.classList.add('hidden');
        alertEl.textContent = '';
    }

    function showSuccessModal() {
        const modal = $('registro-cliente-modal');
        if (!modal) return;
        modal.classList.remove('hidden');
    }

    function hideSuccessModal() {
        const modal = $('registro-cliente-modal');
        if (!modal) return;
        modal.classList.add('hidden');
        modalBackdropClosable = true;
    }

    function setSuccessModalMessage(message) {
        const textEl = $('registro-cliente-modal-message');
        if (!textEl) return;
        textEl.textContent = message;
    }

    function setSuccessModalTitle(title) {
        const titleEl = $('registro-cliente-modal-title');
        if (!titleEl) return;
        titleEl.textContent = title || 'Registro exitoso';
    }

    let modalBackdropClosable = true;

    function showInfoModal({ title, message, backdropClosable = true }) {
        modalBackdropClosable = backdropClosable;
        setSuccessModalTitle(title || 'Registro exitoso');
        setSuccessModalMessage(message || '');
        showSuccessModal();
    }

    function showImportModal(message, progress) {
        const modal = $('registro-import-modal');
        const msgEl = $('registro-import-message');
        const barEl = $('registro-import-progress');
        if (!modal || !msgEl || !barEl) return;

        modal.classList.remove('hidden');
        msgEl.textContent = message;
        barEl.style.width = `${Math.max(0, Math.min(100, progress))}%`;
    }

    function updateImportModal(message, progress) {
        showImportModal(message, progress);
    }

    function hideImportModal() {
        const modal = $('registro-import-modal');
        if (!modal) return;
        modal.classList.add('hidden');
    }

    function getSelectedUserType(formEl) {
        const checked = formEl.querySelector('input[name="user_type"]:checked');
        return checked ? checked.value : '';
    }

    function createStaffRow() {
        const row = document.createElement('div');
        row.className = 'grid grid-cols-1 md:grid-cols-[1fr_120px_auto] gap-3 items-end';

        const optionsMarkup = STAFF_OPTIONS
            .map((option) => `<option value="${option}">${option}</option>`)
            .join('');

        row.innerHTML = `
            <div>
                <label class="block text-xs font-medium text-gray-600 mb-1">Categoría</label>
                <select class="rc-staff-type w-full rounded-lg border border-gray-300 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-primary">
                    <option value="">Selecciona...</option>
                    ${optionsMarkup}
                </select>
            </div>
            <div>
                <label class="block text-xs font-medium text-gray-600 mb-1">Cantidad</label>
                <input class="rc-staff-qty w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary" type="number" min="1" step="1" value="1" />
            </div>
            <button type="button" class="rc-remove-staff px-3 py-2 text-sm rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-50 transition">Quitar</button>
        `;

        return row;
    }

    function getStaffRowsData() {
        const rowsContainer = $('rc-staff-rows');
        if (!rowsContainer) return [];

        const rows = Array.from(rowsContainer.querySelectorAll('div.grid'));
        const data = rows
            .map((row) => {
                const type = row.querySelector('.rc-staff-type')?.value || '';
                const quantityRaw = row.querySelector('.rc-staff-qty')?.value || '';
                const quantity = Number(quantityRaw);
                return {
                    category: type,
                    quantity
                };
            })
            .filter((item) => item.category);

        return data;
    }

    function setClientesStatus(kind, message) {
        const statusEl = $('clientes-table-status');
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

    function renderClientesRows(records) {
        const body = $('clientes-table-body');
        if (!body) return;

        if (!Array.isArray(records) || records.length === 0) {
            body.innerHTML = `
                <tr>
                    <td colspan="10" class="py-8 px-4 text-center text-gray-500">No hay clientes registrados.</td>
                </tr>
            `;
            return;
        }

        body.innerHTML = records
            .map((item) => {
                const staffList = Array.isArray(item.Personal_Necesario)
                    ? item.Personal_Necesario
                        .map((s) => `${Number(s.quantity || 0)} ${s.category || ''}`.trim())
                        .filter(Boolean)
                        .join(', ')
                    : '';

                return `
                    <tr class="border-b border-gray-100 align-top">
                        <td class="py-3 px-4 text-gray-700">${item.ID_Paciente || ''}</td>
                        <td class="py-3 px-4 text-gray-900 font-medium">${escapeHtml(item.Nombre_Completo)}</td>
                        <td class="py-3 px-4 text-gray-700">${escapeHtml(item.Tipo_Usuario)}</td>
                        <td class="py-3 px-4 text-gray-700">${escapeHtml(item.NIT_Cedula)}</td>
                        <td class="py-3 px-4 text-gray-700">${escapeHtml(item.Fecha_Ingreso)}</td>
                        <td class="py-3 px-4 text-gray-700">${escapeHtml(item.Fecha_Alta)}</td>
                        <td class="py-3 px-4 text-gray-700">${escapeHtml(item.Tipo_Habitacion)}</td>
                        <td class="py-3 px-4 text-gray-700">${escapeHtml(item.Dias_Cama)}</td>
                        <td class="py-3 px-4 text-gray-700">${escapeHtml(staffList)}</td>
                        <td class="py-3 px-4 text-gray-700">
                            <div class="flex items-center gap-2">
                                <button type="button" class="clientes-edit-row px-3 py-1 text-xs rounded border border-gray-300 hover:bg-gray-50" data-id="${escapeHtml(item.ID_Paciente)}">Editar</button>
                                <button type="button" class="clientes-delete-row px-3 py-1 text-xs rounded border border-red-300 text-red-700 hover:bg-red-50" data-id="${escapeHtml(item.ID_Paciente)}">Eliminar</button>
                            </div>
                        </td>
                    </tr>
                `;
            })
            .join('');
    }

    async function fetchUsers() {
        const response = await fetch('/api/usuarios', {
            method: 'GET',
            headers: {
                'Content-Type': 'application/json'
            }
        });

        if (!response.ok) {
            throw new Error('No se pudo consultar la lista de usuarios');
        }

        const payload = await response.json();
        return Array.isArray(payload?.records) ? payload.records : [];
    }

    async function updateUserRecord(id, payload) {
        const response = await fetch(`/api/usuarios/${id}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(payload)
        });

        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
            throw new Error(data?.error || 'No se pudo actualizar el usuario.');
        }
        return data;
    }

    async function deleteUserRecord(id) {
        const response = await fetch(`/api/usuarios/${id}`, {
            method: 'DELETE'
        });

        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
            throw new Error(data?.error || 'No se pudo eliminar el usuario.');
        }
        return data;
    }

    function applyClientesFiltersAndRender() {
        const from = $('clientes-filter-from')?.value || '';
        const to = $('clientes-filter-to')?.value || '';
        const type = ($('clientes-filter-type')?.value || '').trim().toLowerCase();
        const search = ($('clientes-filter-search')?.value || '').trim().toLowerCase();

        clientesState.filteredRecords = clientesState.allRecords.filter((item) => {
            const ingreso = String(item.Fecha_Ingreso || '').trim();
            const tipo = String(item.Tipo_Usuario || '').trim().toLowerCase();
            const target = `${String(item.Nombre_Completo || '').toLowerCase()} ${String(item.NIT_Cedula || '').toLowerCase()}`;

            const matchFrom = !from || (ingreso && ingreso >= from);
            const matchTo = !to || (ingreso && ingreso <= to);
            const matchType = !type || tipo === type;
            const matchSearch = !search || target.includes(search);

            return matchFrom && matchTo && matchType && matchSearch;
        });

        renderClientesRows(clientesState.filteredRecords);
    }

    function setDashboardClientesCount(count) {
        const el = $('dashboard-clientes-count');
        if (!el) return;
        const safeCount = Number.isFinite(count) ? count : 0;
        el.textContent = String(safeCount);
    }

    async function refreshClientesTable() {
        const body = $('clientes-table-body');
        if (body) {
            body.innerHTML = `
                <tr>
                    <td colspan="10" class="py-8 px-4 text-center text-gray-500">Cargando registros...</td>
                </tr>
            `;
        }

        try {
            const records = await fetchUsers();
            setClientesStatus('', '');
            clientesState.allRecords = records;
            applyClientesFiltersAndRender();
            setDashboardClientesCount(records.length);
        } catch (error) {
            clientesState.allRecords = [];
            clientesState.filteredRecords = [];
            renderClientesRows([]);
            setClientesStatus('error', 'No se pudo actualizar la tabla de clientes. Verifica que estés ejecutando: python server.py');
        }
    }

    function setClientesEditError(message) {
        const el = $('clientes-edit-error');
        if (!el) return;
        if (!message) {
            el.classList.add('hidden');
            el.textContent = '';
            return;
        }
        el.textContent = message;
        el.classList.remove('hidden');
    }

    function openClientesEditModal(record) {
        clientesState.editingRecord = record;
        $('clientes-edit-id').value = record.ID_Paciente || '';
        $('clientes-edit-name').value = record.Nombre_Completo || '';
        $('clientes-edit-email').value = record.Email || '';
        $('clientes-edit-tax').value = record.NIT_Cedula || '';
        $('clientes-edit-user-type').value = record.Tipo_Usuario || 'Individual';
        $('clientes-edit-admission').value = record.Fecha_Ingreso || '';
        $('clientes-edit-discharge').value = record.Fecha_Alta || '';
        $('clientes-edit-diagnosis').value = record.Diagnostico_Principal || '';
        $('clientes-edit-procedure').value = record.Procedimiento_Realizado || '';
        $('clientes-edit-room').value = record.Tipo_Habitacion || '';
        $('clientes-edit-bed-days').value = record.Dias_Cama || '0';
        setClientesEditError('');
        $('clientes-edit-modal')?.classList.remove('hidden');
    }

    function closeClientesEditModal() {
        $('clientes-edit-modal')?.classList.add('hidden');
        setClientesEditError('');
        clientesState.editingRecord = null;
    }

    function validateClientesEditPayload(payload) {
        const required = [
            'Fecha_Ingreso',
            'Fecha_Alta',
            'Diagnostico_Principal',
            'Procedimiento_Realizado',
            'Tipo_Habitacion',
            'Dias_Cama',
            'Insumos_Usados',
            'Equipo_Usado',
            'Tipo_Usuario',
            'Nombre_Completo',
            'Email',
            'NIT_Cedula'
        ];

        const missing = required.filter((key) => !String(payload[key] || '').trim());
        if (missing.length > 0) {
            return `Completa los campos obligatorios: ${missing.join(', ')}`;
        }

        if (!EMAIL_REGEX.test(String(payload.Email || '').trim())) {
            return 'Email inválido.';
        }

        const admissionDate = parseDate(payload.Fecha_Ingreso);
        const dischargeDate = parseDate(payload.Fecha_Alta);
        if (!admissionDate || !dischargeDate) {
            return 'Fechas inválidas.';
        }

        if (admissionDate >= dischargeDate) {
            return 'Fecha_Ingreso debe ser menor a Fecha_Alta.';
        }

        const bedDays = Number(payload.Dias_Cama);
        if (!Number.isInteger(bedDays) || bedDays < 0) {
            return 'Dias_Cama debe ser entero mayor o igual a 0.';
        }

        const diff = getDiffDays(admissionDate, dischargeDate);
        if (bedDays > diff) {
            return `Dias_Cama no puede ser mayor a ${diff}.`;
        }

        const taxId = String(payload.NIT_Cedula || '').trim();
        if (!/^\d{6,10}$/.test(taxId)) {
            return 'NIT/Cédula debe tener solo números (6-10 dígitos).';
        }

        return '';
    }

    function buildClientesEditPayload() {
        const original = clientesState.editingRecord || {};
        return {
            Fecha_Ingreso: ($('clientes-edit-admission')?.value || '').trim(),
            Fecha_Alta: ($('clientes-edit-discharge')?.value || '').trim(),
            Diagnostico_Principal: ($('clientes-edit-diagnosis')?.value || '').trim(),
            Procedimiento_Realizado: ($('clientes-edit-procedure')?.value || '').trim(),
            Tipo_Habitacion: ($('clientes-edit-room')?.value || '').trim(),
            Dias_Cama: ($('clientes-edit-bed-days')?.value || '').trim(),
            Insumos_Usados: String(original.Insumos_Usados || '').trim() || 'No especificado',
            Equipo_Usado: String(original.Equipo_Usado || '').trim() || 'No especificado',
            Personal_Necesario: Array.isArray(original.Personal_Necesario) && original.Personal_Necesario.length > 0
                ? original.Personal_Necesario
                : [{ category: 'Médico general', quantity: 1 }],
            Tipo_Usuario: ($('clientes-edit-user-type')?.value || '').trim(),
            Nombre_Completo: ($('clientes-edit-name')?.value || '').trim(),
            Email: ($('clientes-edit-email')?.value || '').trim(),
            NIT_Cedula: ($('clientes-edit-tax')?.value || '').trim()
        };
    }

    function validateForm(formEl) {
        let isValid = true;

        const fullNameEl = $('rc-full-name');
        const emailEl = $('rc-email');
        const taxIdEl = $('rc-tax-id');
        const admissionEl = $('rc-admission-date');
        const dischargeEl = $('rc-discharge-date');
        const bedDaysEl = $('rc-bed-days');

        setFieldError(fullNameEl, $('rc-error-full-name'), '');
        setFieldError(emailEl, $('rc-error-email'), '');
        setFieldError(taxIdEl, $('rc-error-tax-id'), '');
        setRadioGroupError($('rc-error-user-type'), '');
        setFieldError(admissionEl, $('rc-error-admission-date'), '');
        setFieldError(dischargeEl, $('rc-error-discharge-date'), '');
        setFieldError(bedDaysEl, $('rc-error-bed-days'), '');
        setRadioGroupError($('rc-error-staff'), '');

        const fullName = (fullNameEl?.value || '').trim();
        if (!fullName) {
            setFieldError(fullNameEl, $('rc-error-full-name'), 'El nombre completo es obligatorio.');
            isValid = false;
        }

        const email = (emailEl?.value || '').trim();
        if (!email) {
            setFieldError(emailEl, $('rc-error-email'), 'El email es obligatorio.');
            isValid = false;
        } else if (!EMAIL_REGEX.test(email)) {
            setFieldError(emailEl, $('rc-error-email'), 'El email no tiene un formato válido.');
            isValid = false;
        }

        const taxId = (taxIdEl?.value || '').trim();
        if (!taxId) {
            setFieldError(taxIdEl, $('rc-error-tax-id'), 'El NIT/Cédula es obligatorio.');
            isValid = false;
        } else {
            const onlyDigits = /^\d+$/.test(taxId);
            if (!onlyDigits) {
                setFieldError(taxIdEl, $('rc-error-tax-id'), 'El NIT/Cédula debe ser numérico (solo dígitos).');
                isValid = false;
            } else if (taxId.length > 10) {
                setFieldError(taxIdEl, $('rc-error-tax-id'), 'El NIT/Cédula no puede superar 10 dígitos.');
                isValid = false;
            } else if (taxId.length < 6) {
                setFieldError(taxIdEl, $('rc-error-tax-id'), 'El NIT/Cédula debe tener al menos 6 dígitos.');
                isValid = false;
            }
        }

        const userType = getSelectedUserType(formEl);
        if (!userType) {
            setRadioGroupError($('rc-error-user-type'), 'Selecciona un tipo de usuario.');
            isValid = false;
        }

        const admissionDate = parseDate(admissionEl?.value || '');
        if (!admissionDate) {
            setFieldError(admissionEl, $('rc-error-admission-date'), 'La fecha de ingreso es obligatoria y debe ser válida.');
            isValid = false;
        }

        const dischargeDate = parseDate(dischargeEl?.value || '');
        if (!dischargeEl?.value) {
            setFieldError(dischargeEl, $('rc-error-discharge-date'), 'La fecha de alta es obligatoria.');
            isValid = false;
        } else if (!dischargeDate) {
            setFieldError(dischargeEl, $('rc-error-discharge-date'), 'La fecha de alta debe ser válida.');
            isValid = false;
        }

        if (admissionDate && dischargeDate && admissionDate >= dischargeDate) {
            setFieldError(dischargeEl, $('rc-error-discharge-date'), 'La fecha de ingreso debe ser menor a la fecha de alta.');
            isValid = false;
        }

        const bedDaysRaw = (bedDaysEl?.value || '').trim();
        if (!bedDaysRaw) {
            setFieldError(bedDaysEl, $('rc-error-bed-days'), 'Bed_Days es obligatorio.');
            isValid = false;
        } else {
            const bedDaysNum = Number(bedDaysRaw);
            const isInteger = Number.isInteger(bedDaysNum);
            if (!Number.isFinite(bedDaysNum) || bedDaysNum < 0 || !isInteger) {
                setFieldError(bedDaysEl, $('rc-error-bed-days'), 'Bed_Days debe ser un número entero igual o mayor a 0.');
                isValid = false;
            } else if (admissionDate && dischargeDate) {
                const stayDiff = getDiffDays(admissionDate, dischargeDate);
                if (bedDaysNum > stayDiff) {
                    setFieldError(bedDaysEl, $('rc-error-bed-days'), `Bed_Days no puede ser mayor a ${stayDiff} (diferencia entre Ingreso y Alta).`);
                    isValid = false;
                }
            }
        }

        const primaryDiagnosis = ($('rc-primary-diagnosis')?.value || '').trim();
        if (!primaryDiagnosis) {
            setFieldError($('rc-primary-diagnosis'), $('rc-error-primary-diagnosis'), 'Primary_Diagnosis es obligatorio.');
            isValid = false;
        } else {
            setFieldError($('rc-primary-diagnosis'), $('rc-error-primary-diagnosis'), '');
        }

        const procedurePerformed = ($('rc-procedure')?.value || '').trim();
        if (!procedurePerformed) {
            setFieldError($('rc-procedure'), $('rc-error-procedure'), 'Procedure_Performed es obligatorio.');
            isValid = false;
        } else {
            setFieldError($('rc-procedure'), $('rc-error-procedure'), '');
        }

        const roomType = ($('rc-room-type')?.value || '').trim();
        if (!roomType) {
            setFieldError($('rc-room-type'), $('rc-error-room-type'), 'Room_Type es obligatorio.');
            isValid = false;
        } else {
            setFieldError($('rc-room-type'), $('rc-error-room-type'), '');
        }

        const suppliesUsed = ($('rc-supplies')?.value || '').trim();
        if (!suppliesUsed) {
            setFieldError($('rc-supplies'), $('rc-error-supplies'), 'Supplies_Used es obligatorio.');
            isValid = false;
        } else {
            setFieldError($('rc-supplies'), $('rc-error-supplies'), '');
        }

        const equipmentUsed = ($('rc-equipment')?.value || '').trim();
        if (!equipmentUsed) {
            setFieldError($('rc-equipment'), $('rc-error-equipment'), 'Equipment_Used es obligatorio.');
            isValid = false;
        } else {
            setFieldError($('rc-equipment'), $('rc-error-equipment'), '');
        }

        const staffRowsData = getStaffRowsData();
        if (staffRowsData.length === 0) {
            setRadioGroupError($('rc-error-staff'), 'Staff_Needed es obligatorio.');
            isValid = false;
        }

        const hasInvalidStaffQty = staffRowsData.some((item) => !Number.isInteger(item.quantity) || item.quantity < 1);
        if (hasInvalidStaffQty) {
            setRadioGroupError($('rc-error-staff'), 'Cada registro de personal debe tener una cantidad entera mayor o igual a 1.');
            isValid = false;
        }

        return isValid;
    }

    function collectData(formEl) {
        const data = {
            full_name: ($('rc-full-name')?.value || '').trim(),
            email: ($('rc-email')?.value || '').trim(),
            tax_id: ($('rc-tax-id')?.value || '').trim(),
            user_type: getSelectedUserType(formEl),
            admission_date: $('rc-admission-date')?.value || '',
            discharge_date: $('rc-discharge-date')?.value || '',
            primary_diagnosis: ($('rc-primary-diagnosis')?.value || '').trim(),
            procedure_performed: ($('rc-procedure')?.value || '').trim(),
            room_type: $('rc-room-type')?.value || '',
            bed_days: ($('rc-bed-days')?.value || '').trim(),
            supplies_used: ($('rc-supplies')?.value || '').trim(),
            equipment_used: ($('rc-equipment')?.value || '').trim(),
            staff_needed: getStaffRowsData(),
            created_at: new Date().toISOString()
        };

        return data;
    }

    function toDbRecord(formData) {
        return {
            ID_Paciente: '',
            Fecha_Ingreso: formData.admission_date,
            Fecha_Alta: formData.discharge_date,
            Diagnostico_Principal: formData.primary_diagnosis,
            Procedimiento_Realizado: formData.procedure_performed,
            Tipo_Habitacion: formData.room_type,
            Dias_Cama: formData.bed_days,
            Insumos_Usados: formData.supplies_used,
            Equipo_Usado: formData.equipment_used,
            Personal_Necesario: formData.staff_needed,
            Tipo_Usuario: formData.user_type === 'empresa' ? 'Empresa' : 'Individual',
            Nombre_Completo: formData.full_name,
            Email: formData.email,
            NIT_Cedula: formData.tax_id
        };
    }

    function persistDataFallback(record) {
        try {
            const key = 'lh_connect_registro_clientes';
            const existingRaw = localStorage.getItem(key);
            const existing = existingRaw ? JSON.parse(existingRaw) : [];
            if (Array.isArray(existing)) {
                existing.push(record);
                localStorage.setItem(key, JSON.stringify(existing));
            } else {
                localStorage.setItem(key, JSON.stringify([record]));
            }
        } catch (e) {
            // Si localStorage falla, no bloqueamos el registro (solo es demo).
            console.warn('No se pudo guardar el registro en localStorage:', e);
        }
    }

    async function persistData(record) {
        const response = await fetch('/api/usuarios', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(record)
        });

        if (!response.ok) {
            let message = 'No se pudo guardar en data/usuarios.db';
            try {
                const payload = await response.json();
                if (payload?.error) {
                    message = payload.error;
                }

                if (response.status === 409 && payload?.duplicate) {
                    const err = new Error(message);
                    err.code = 'DUPLICATE_USER';
                    err.duplicate = payload.duplicate;
                    throw err;
                }
            } catch (e) {
                if (e && e.code === 'DUPLICATE_USER') {
                    throw e;
                }
                // Ignorar parse de respuesta no-JSON
            }
            throw new Error(message);
        }

        return response.json();
    }

    async function persistBulkData(records) {
        const response = await fetch('/api/usuarios/import', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ records })
        });

        if (!response.ok) {
            let message = 'No se pudo importar el archivo CSV';
            try {
                const payload = await response.json();
                if (payload?.error) {
                    message = payload.error;
                }
                console.error('[Import CSV] Error API /api/usuarios/import:', {
                    status: response.status,
                    statusText: response.statusText,
                    error: payload?.error,
                    payload
                });
            } catch (_) {
                // Ignorar parse de respuesta no-JSON
                console.error('[Import CSV] Error API /api/usuarios/import (respuesta no JSON):', {
                    status: response.status,
                    statusText: response.statusText
                });
            }
            throw new Error(message);
        }

        return response.json();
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

    function toIsoDate(rawValue) {
        const value = String(rawValue || '').trim();
        if (!value) return '';

        // Acepta formatos ISO con hora, por ejemplo:
        // 2024-10-06 05:30:28
        // 2024-10-06T05:30:28
        // 2024-10-06T05:30:28Z
        // (Se normaliza a YYYY-MM-DD)
        const isoDateTimeMatch = value.match(/^(\d{4}-\d{2}-\d{2})(?:[T\s]\d{2}:\d{2}(?::\d{2})?(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})?$/);
        if (isoDateTimeMatch) {
            const isoDate = isoDateTimeMatch[1];
            const [yearText, monthText, dayText] = isoDate.split('-');
            const year = Number(yearText);
            const month = Number(monthText);
            const day = Number(dayText);
            const dateObj = new Date(year, month - 1, day);
            if (
                dateObj.getFullYear() !== year
                || dateObj.getMonth() !== month - 1
                || dateObj.getDate() !== day
            ) {
                return '';
            }
            return isoDate;
        }

        const match = value.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+\d{1,2}:\d{1,2})?$/);
        if (match) {
            const day = Number(match[1]);
            const month = Number(match[2]);
            const year = Number(match[3]);
            const dateObj = new Date(year, month - 1, day);
            if (
                dateObj.getFullYear() !== year
                || dateObj.getMonth() !== month - 1
                || dateObj.getDate() !== day
            ) {
                return '';
            }
            const monthText = String(month).padStart(2, '0');
            const dayText = String(day).padStart(2, '0');
            return `${year}-${monthText}-${dayText}`;
        }

        if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
            const [yearText, monthText, dayText] = value.split('-');
            const year = Number(yearText);
            const month = Number(monthText);
            const day = Number(dayText);
            const dateObj = new Date(year, month - 1, day);
            if (
                dateObj.getFullYear() !== year
                || dateObj.getMonth() !== month - 1
                || dateObj.getDate() !== day
            ) {
                return '';
            }
            return value;
        }

        return '';
    }

    function normalizeUserType(rawValue) {
        const value = String(rawValue || '').trim().toLowerCase();
        if (value === 'empresa') return 'Empresa';
        if (value === 'individual') return 'Individual';
        return '';
    }

    function mapStaffCategory(rawRole) {
        const role = String(rawRole || '').trim().toLowerCase();
        if (!role) return '';
        if (role.includes('surgeon') || role.includes('cirujan')) return 'cirujano';
        if (role.includes('nurse') || role.includes('enfermer')) return 'auxiliar de enfermería';
        if (role.includes('doctor') || role.includes('médico') || role.includes('medico')) return 'Médico general';
        return '';
    }

    function parseStaffNeeded(rawValue) {
        const source = String(rawValue || '').trim();
        if (!source) return [];

        return source
            .split(',')
            .map((chunk) => chunk.trim())
            .filter(Boolean)
            .map((chunk) => {
                const match = chunk.match(/^(\d+)\s+(.+)$/);
                if (!match) return null;
                const quantity = Number(match[1]);
                const category = mapStaffCategory(match[2]);
                if (!category || !Number.isInteger(quantity) || quantity < 1) return null;
                return { category, quantity };
            })
            .filter(Boolean);
    }

    function ensureCsvHeaders(headerMap) {
        const missing = REQUIRED_CSV_HEADERS.filter((name) => !(name in headerMap));
        return missing;
    }

    function buildRecordFromCsvRow(rowMap, rowNumber) {
        const patientId = String(rowMap.Patient_ID || '').trim();
        const admission = toIsoDate(rowMap.Admission_Date);
        const discharge = toIsoDate(rowMap.Discharge_Date);
        const diagnosis = String(rowMap.Primary_Diagnosis || '').trim();
        const procedure = String(rowMap.Procedure_Performed || '').trim();
        const roomType = String(rowMap.Room_Type || '').trim();
        const bedDaysRaw = String(rowMap.Bed_Days || '').trim();
        const supplies = String(rowMap.Supplies_Used || '').trim();
        const equipment = String(rowMap.Equipment_Used || '').trim();
        const userType = normalizeUserType(rowMap.User_Type);
        const staff = parseStaffNeeded(rowMap.Staff_Needed);
        let nit = patientId.replace(/\D/g, '');
        const email = patientId ? `${patientId}@gmail.com` : '';

        const missingOrInvalid = [];
        if (!patientId) missingOrInvalid.push('Patient_ID');
        if (!admission) missingOrInvalid.push('Admission_Date (formato esperado YYYY-MM-DD)');
        if (!discharge) missingOrInvalid.push('Discharge_Date (formato esperado YYYY-MM-DD)');
        if (!diagnosis) missingOrInvalid.push('Primary_Diagnosis');
        if (!procedure) missingOrInvalid.push('Procedure_Performed');
        if (!roomType) missingOrInvalid.push('Room_Type');
        if (!bedDaysRaw) missingOrInvalid.push('Bed_Days');
        if (!supplies) missingOrInvalid.push('Supplies_Used');
        if (!equipment) missingOrInvalid.push('Equipment_Used');
        if (!userType) missingOrInvalid.push('User_Type (Empresa/Individual)');

        if (missingOrInvalid.length > 0) {
            console.error('[Import CSV] Validación fila inválida:', {
                rowNumber,
                missingOrInvalid,
                rawRow: rowMap
            });
            throw new Error(`Fila ${rowNumber}: campos obligatorios vacíos o inválidos: ${missingOrInvalid.join(', ')}`);
        }

        if (!/^\d+$/.test(bedDaysRaw)) {
            throw new Error(`Fila ${rowNumber}: Bed_Days debe ser numérico entero.`);
        }

        // Modo permisivo (importación): si no hay dígitos en Patient_ID, usar el mismo valor como NIT/Cédula.
        if (!nit) {
            nit = patientId;
            console.warn('[Import CSV] Patient_ID sin dígitos; usando Patient_ID como NIT/Cédula:', { rowNumber, patientId });
        }

        // Modo permisivo (importación): no bloquear por formato de Staff_Needed.
        // Se guarda vacío y se deja warning para revisar luego.
        if (staff.length === 0) {
            console.warn('[Import CSV] Staff_Needed sin formato válido; se importará como vacío:', { rowNumber, raw: rowMap.Staff_Needed });
        }

        // Modo permisivo (importación): no bloquear por Admission_Date/Discharge_Date invertidas
        // ni por Bed_Days > diferencia de días. Solo log.
        const admissionDate = parseDate(admission);
        const dischargeDate = parseDate(discharge);
        if (admissionDate && dischargeDate) {
            if (admissionDate >= dischargeDate) {
                console.warn('[Import CSV] Fechas invertidas o iguales; se importará igual:', {
                    rowNumber,
                    Admission_Date: admission,
                    Discharge_Date: discharge
                });
            }

            const bedDays = Number(bedDaysRaw);
            const diffDays = getDiffDays(admissionDate, dischargeDate);
            if (Number.isFinite(bedDays) && bedDays > diffDays) {
                console.warn('[Import CSV] Bed_Days mayor a diferencia de días; se importará igual:', {
                    rowNumber,
                    Bed_Days: bedDays,
                    diffDays
                });
            }
        }

        return {
            ID_Paciente: '',
            Fecha_Ingreso: admission,
            Fecha_Alta: discharge,
            Diagnostico_Principal: diagnosis,
            Procedimiento_Realizado: procedure,
            Tipo_Habitacion: roomType,
            Dias_Cama: bedDaysRaw,
            Insumos_Usados: supplies,
            Equipo_Usado: equipment,
            Personal_Necesario: staff,
            Tipo_Usuario: userType,
            Nombre_Completo: patientId,
            Email: email,
            NIT_Cedula: nit
        };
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

            const record = buildRecordFromCsvRow(rowMap, rowNumber);
            records.push(record);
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

    function attach() {
        const formEl = $('registro-clientes-form');
        const taxIdEl = $('rc-tax-id');
        const addStaffBtn = $('rc-add-staff');
        const staffRows = $('rc-staff-rows');
        const modalCloseBtn = $('registro-cliente-modal-close');
        const modal = $('registro-cliente-modal');
        const clientesRefreshBtn = $('clientes-refresh');
        const importBtn = $('rc-import-btn');
        const importFileInput = $('rc-import-file');
        const clientesTableBody = $('clientes-table-body');
        const clientesEditModal = $('clientes-edit-modal');
        const clientesEditCancel = $('clientes-edit-cancel');
        const clientesEditSave = $('clientes-edit-save');

        if (!formEl) return;

        if (staffRows && staffRows.children.length === 0) {
            staffRows.appendChild(createStaffRow());
        }

        if (taxIdEl) {
            taxIdEl.addEventListener('input', () => {
                const cleaned = (taxIdEl.value || '').replace(/\D/g, '').slice(0, 10);
                taxIdEl.value = cleaned;
            });
        }

        if (addStaffBtn && staffRows) {
            addStaffBtn.addEventListener('click', () => {
                staffRows.appendChild(createStaffRow());
            });

            staffRows.addEventListener('click', (event) => {
                const target = event.target;
                if (!(target instanceof HTMLElement)) return;

                if (target.classList.contains('rc-remove-staff')) {
                    const row = target.closest('div.grid');
                    if (!row) return;
                    if (staffRows.children.length === 1) {
                        const select = row.querySelector('.rc-staff-type');
                        const qty = row.querySelector('.rc-staff-qty');
                        if (select) select.value = '';
                        if (qty) qty.value = '1';
                        return;
                    }
                    row.remove();
                }
            });
        }

        if (modalCloseBtn) {
            modalCloseBtn.addEventListener('click', hideSuccessModal);
        }

        if (modal) {
            modal.addEventListener('click', (event) => {
                if (event.target === modal) {
                    if (modalBackdropClosable) {
                        hideSuccessModal();
                    }
                }
            });
        }

        if (clientesRefreshBtn) {
            clientesRefreshBtn.addEventListener('click', () => {
                refreshClientesTable();
            });
        }

        ['clientes-filter-from', 'clientes-filter-to', 'clientes-filter-type'].forEach((id) => {
            const input = $(id);
            if (!input) return;
            input.addEventListener('change', () => {
                applyClientesFiltersAndRender();
            });
        });

        const clientesSearch = $('clientes-filter-search');
        if (clientesSearch) {
            clientesSearch.addEventListener('input', () => {
                applyClientesFiltersAndRender();
            });
        }

        if (clientesTableBody) {
            clientesTableBody.addEventListener('click', async (event) => {
                const target = event.target;
                if (!(target instanceof HTMLElement)) return;

                const editBtn = target.closest('.clientes-edit-row');
                if (editBtn instanceof HTMLElement) {
                    const id = String(editBtn.dataset.id || '');
                    const record = clientesState.filteredRecords.find((item) => String(item.ID_Paciente) === id);
                    if (record) {
                        openClientesEditModal(record);
                    }
                    return;
                }

                const deleteBtn = target.closest('.clientes-delete-row');
                if (deleteBtn instanceof HTMLElement) {
                    const id = String(deleteBtn.dataset.id || '');
                    if (!id) return;

                    const confirmed = window.confirm('¿Seguro que deseas eliminar este cliente?');
                    if (!confirmed) return;

                    try {
                        await deleteUserRecord(id);
                        setClientesStatus('success', 'Cliente eliminado correctamente.');
                        await refreshClientesTable();
                    } catch (error) {
                        setClientesStatus('error', error.message || 'No se pudo eliminar el cliente.');
                    }
                }
            });
        }

        clientesEditCancel?.addEventListener('click', () => {
            closeClientesEditModal();
        });

        clientesEditModal?.addEventListener('click', (event) => {
            if (event.target === clientesEditModal) {
                closeClientesEditModal();
            }
        });

        clientesEditSave?.addEventListener('click', async () => {
            const userId = $('clientes-edit-id')?.value || '';
            if (!userId) return;

            const payload = buildClientesEditPayload();
            const validationError = validateClientesEditPayload(payload);
            if (validationError) {
                setClientesEditError(validationError);
                return;
            }

            try {
                await updateUserRecord(userId, payload);
                closeClientesEditModal();
                setClientesStatus('success', 'Cliente actualizado correctamente.');
                await refreshClientesTable();
            } catch (error) {
                setClientesEditError(error.message || 'No se pudo guardar la edición.');
            }
        });

        if (importBtn && importFileInput) {
            importBtn.addEventListener('click', () => {
                importFileInput.value = '';
                importFileInput.click();
            });

            importFileInput.addEventListener('change', async (event) => {
                const file = event.target?.files?.[0];
                if (!file) return;

                try {
                    hideAlert();
                    showImportModal('Leyendo archivo CSV...', 5);
                    const csvText = await readFileAsText(file);

                    updateImportModal('Validando estructura y filas...', 35);
                    const records = parseCsvToRecords(csvText);

                    updateImportModal(`Importando ${records.length} clientes...`, 70);
                    const result = await persistBulkData(records);

                    updateImportModal('Finalizando importación...', 100);
                    hideImportModal();

                    refreshClientesTable();
                    const createdCount = result?.records?.length ?? records.length;
                    const skipped = Array.isArray(result?.skipped) ? result.skipped : [];

                    if (skipped.length > 0) {
                        const lines = skipped
                            .map((item) => `- ${item?.Nombre_Completo || ''} (${item?.NIT_Cedula || ''})`)
                            .join('\n');
                        showInfoModal({
                            title: 'Importación finalizada',
                            message: `${createdCount} clientes fueron registrados correctamente.\n\nSe omitieron ${skipped.length} duplicados (ya estaban registrados):\n${lines}`,
                            backdropClosable: false
                        });
                    } else {
                        showInfoModal({
                            title: 'Importación finalizada',
                            message: `${createdCount} clientes fueron registrados correctamente.`,
                            backdropClosable: true
                        });
                    }
                } catch (error) {
                    hideImportModal();
                    console.error('[Import CSV] Falló la importación:', error);
                    showAlert('error', `No se pudo importar el archivo: ${error.message}`);
                }
            });
        }

        // Limpia alert al cambiar de vista
        document.addEventListener('viewChanged', (e) => {
            if (e?.detail?.view === 'registro-clientes') {
                hideAlert();
                hideSuccessModal();
                hideImportModal();
            }

            if (e?.detail?.view === 'clientes') {
                refreshClientesTable();
            }
        });

        formEl.addEventListener('submit', async (e) => {
            e.preventDefault();
            hideAlert();

            const ok = validateForm(formEl);
            if (!ok) {
                showAlert('error', 'Revisa los campos marcados en rojo antes de registrar.');
                return;
            }

            const formData = collectData(formEl);
            const dbRecord = toDbRecord(formData);

            try {
                const result = await persistData(dbRecord);
                console.log('[Registro Clientes] Registro guardado en archivo:', result?.record || dbRecord);
                showInfoModal({
                    title: 'Registro exitoso',
                    message: 'El cliente ha sido registrado correctamente.',
                    backdropClosable: true
                });
                formEl.reset();
                refreshClientesTable();

                if (staffRows) {
                    staffRows.innerHTML = '';
                    staffRows.appendChild(createStaffRow());
                }
            } catch (error) {
                if (error && error.code === 'DUPLICATE_USER' && error.duplicate) {
                    const dup = error.duplicate;
                    showInfoModal({
                        title: 'Usuario ya registrado',
                        message: `Este usuario ya está registrado:\n\nNombre: ${dup.Nombre_Completo || ''}\nNIT/Cédula: ${dup.NIT_Cedula || ''}`,
                        backdropClosable: false
                    });
                    return;
                }

                console.warn('[Registro Clientes] Guardado en archivo no disponible, usando fallback localStorage:', error);
                persistDataFallback(dbRecord);
                showAlert('error', 'No se pudo escribir en data/usuarios.db con el servidor actual. Se guardó en almacenamiento local. Para guardar en base de datos y actualizar la tabla, ejecuta: python server.py');
            }
        });

        // Validación inmediata (suave) en blur
        const liveValidateIds = [
            'rc-full-name',
            'rc-email',
            'rc-tax-id',
            'rc-admission-date',
            'rc-discharge-date',
            'rc-bed-days',
            'rc-primary-diagnosis',
            'rc-procedure',
            'rc-room-type',
            'rc-supplies',
            'rc-equipment'
        ];

        liveValidateIds.forEach((id) => {
            const el = $(id);
            if (!el) return;
            el.addEventListener('blur', () => {
                validateForm(formEl);
            });
        });

        const radios = formEl.querySelectorAll('input[name="user_type"]');
        radios.forEach((r) => {
            r.addEventListener('change', () => {
                validateForm(formEl);
            });
        });

        if (staffRows) {
            staffRows.addEventListener('change', () => {
                validateForm(formEl);
            });

            staffRows.addEventListener('input', () => {
                validateForm(formEl);
            });
        }

        refreshClientesTable();
    }

    document.addEventListener('DOMContentLoaded', attach);
})();
