import json
import sqlite3
import re
from datetime import datetime
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
DB_FILE = BASE_DIR / 'data' / 'usuarios.db'
INVENTORY_DB_FILE = BASE_DIR / 'data' / 'inventario.db'


def get_connection() -> sqlite3.Connection:
    DB_FILE.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(DB_FILE)
    conn.row_factory = sqlite3.Row
    return conn


def get_inventory_connection() -> sqlite3.Connection:
    INVENTORY_DB_FILE.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(INVENTORY_DB_FILE)
    conn.row_factory = sqlite3.Row
    return conn


def init_db() -> None:
    with get_connection() as conn:
        conn.execute(
            '''
            CREATE TABLE IF NOT EXISTS usuarios (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                fecha_ingreso TEXT,
                fecha_alta TEXT,
                diagnostico_principal TEXT,
                procedimiento_realizado TEXT,
                tipo_habitacion TEXT,
                dias_cama TEXT,
                insumos_usados TEXT,
                equipo_usado TEXT,
                personal_necesario TEXT,
                tipo_usuario TEXT,
                nombre_completo TEXT,
                email TEXT,
                nit_cedula TEXT,
                fecha_registro TEXT
            )
            '''
        )
        conn.commit()


def init_inventory_db() -> None:
    with get_inventory_connection() as conn:
        conn.execute(
            '''
            CREATE TABLE IF NOT EXISTS inventario (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                fecha TEXT,
                item_id TEXT,
                item_type TEXT,
                item_name TEXT,
                current_stock INTEGER,
                min_required INTEGER,
                max_capacity INTEGER,
                unit_cost REAL,
                avg_usage_per_day INTEGER,
                restock_lead_time INTEGER,
                vendor_id TEXT,
                fecha_registro TEXT
            )
            '''
        )
        conn.commit()


def parse_int(value, default: int = 0) -> int:
    try:
        return int(str(value).strip())
    except (TypeError, ValueError):
        return default


def parse_float(value, default: float = 0.0) -> float:
    try:
        return float(str(value).strip())
    except (TypeError, ValueError):
        return default


def validate_inventory_payload(payload: dict) -> tuple[bool, str, dict]:
    if not isinstance(payload, dict):
        return False, 'Registro inválido', {}

    required_fields = [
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
    ]

    for field in required_fields:
        if has_blank(payload.get(field)):
            return False, f'Campo obligatorio vacío: {field}', {}

    normalized = {
        'Date': str(payload.get('Date', '')).strip(),
        'Item_ID': str(payload.get('Item_ID', '')).strip(),
        'Item_Type': str(payload.get('Item_Type', '')).strip(),
        'Item_Name': str(payload.get('Item_Name', '')).strip(),
        'Current_Stock': parse_int(payload.get('Current_Stock', 0)),
        'Min_Required': parse_int(payload.get('Min_Required', 0)),
        'Max_Capacity': parse_int(payload.get('Max_Capacity', 0)),
        'Unit_Cost': parse_float(payload.get('Unit_Cost', 0)),
        'Avg_Usage_Per_Day': parse_int(payload.get('Avg_Usage_Per_Day', 0)),
        'Restock_Lead_Time': parse_int(payload.get('Restock_Lead_Time', 0)),
        'Vendor_ID': str(payload.get('Vendor_ID', '')).strip()
    }

    try:
        datetime.strptime(normalized['Date'], '%Y-%m-%d')
    except ValueError:
        return False, 'Date inválida (use YYYY-MM-DD)', {}

    numeric_fields = [
        'Current_Stock',
        'Min_Required',
        'Max_Capacity',
        'Unit_Cost',
        'Avg_Usage_Per_Day',
        'Restock_Lead_Time'
    ]
    for field in numeric_fields:
        if normalized[field] < 0:
            return False, f'{field} no puede ser negativo', {}

    return True, '', normalized


def replace_inventory(records: list[dict]) -> list[dict]:
    created: list[dict] = []
    with get_inventory_connection() as conn:
        cursor = conn.cursor()
        cursor.execute('BEGIN')
        try:
            cursor.execute('DELETE FROM inventario')
            for payload in records:
                fecha_registro = datetime.utcnow().isoformat() + 'Z'
                cursor.execute(
                    '''
                    INSERT INTO inventario (
                        fecha,
                        item_id,
                        item_type,
                        item_name,
                        current_stock,
                        min_required,
                        max_capacity,
                        unit_cost,
                        avg_usage_per_day,
                        restock_lead_time,
                        vendor_id,
                        fecha_registro
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    ''',
                    (
                        payload.get('Date', ''),
                        payload.get('Item_ID', ''),
                        payload.get('Item_Type', ''),
                        payload.get('Item_Name', ''),
                        parse_int(payload.get('Current_Stock', 0)),
                        parse_int(payload.get('Min_Required', 0)),
                        parse_int(payload.get('Max_Capacity', 0)),
                        parse_float(payload.get('Unit_Cost', 0)),
                        parse_int(payload.get('Avg_Usage_Per_Day', 0)),
                        parse_int(payload.get('Restock_Lead_Time', 0)),
                        payload.get('Vendor_ID', ''),
                        fecha_registro
                    )
                )

                created.append(
                    {
                        'ID': str(cursor.lastrowid),
                        'Date': payload.get('Date', ''),
                        'Item_ID': payload.get('Item_ID', ''),
                        'Item_Type': payload.get('Item_Type', ''),
                        'Item_Name': payload.get('Item_Name', ''),
                        'Current_Stock': parse_int(payload.get('Current_Stock', 0)),
                        'Min_Required': parse_int(payload.get('Min_Required', 0)),
                        'Max_Capacity': parse_int(payload.get('Max_Capacity', 0)),
                        'Unit_Cost': parse_float(payload.get('Unit_Cost', 0)),
                        'Avg_Usage_Per_Day': parse_int(payload.get('Avg_Usage_Per_Day', 0)),
                        'Restock_Lead_Time': parse_int(payload.get('Restock_Lead_Time', 0)),
                        'Vendor_ID': payload.get('Vendor_ID', ''),
                        'Fecha_Registro': fecha_registro
                    }
                )

            conn.commit()
        except Exception:
            conn.rollback()
            raise

    return created


def list_inventory() -> list[dict]:
    with get_inventory_connection() as conn:
        rows = conn.execute(
            '''
            SELECT
                id,
                fecha,
                item_id,
                item_type,
                item_name,
                current_stock,
                min_required,
                max_capacity,
                unit_cost,
                avg_usage_per_day,
                restock_lead_time,
                vendor_id,
                fecha_registro
            FROM inventario
            ORDER BY id DESC
            '''
        ).fetchall()

    return [
        {
            'ID': str(row['id']),
            'Date': row['fecha'] or '',
            'Item_ID': row['item_id'] or '',
            'Item_Type': row['item_type'] or '',
            'Item_Name': row['item_name'] or '',
            'Current_Stock': row['current_stock'] or 0,
            'Min_Required': row['min_required'] or 0,
            'Max_Capacity': row['max_capacity'] or 0,
            'Unit_Cost': row['unit_cost'] or 0,
            'Avg_Usage_Per_Day': row['avg_usage_per_day'] or 0,
            'Restock_Lead_Time': row['restock_lead_time'] or 0,
            'Vendor_ID': row['vendor_id'] or '',
            'Fecha_Registro': row['fecha_registro'] or ''
        }
        for row in rows
    ]


def get_inventory_by_id(record_id: int) -> dict | None:
    with get_inventory_connection() as conn:
        row = conn.execute(
            '''
            SELECT
                id,
                fecha,
                item_id,
                item_type,
                item_name,
                current_stock,
                min_required,
                max_capacity,
                unit_cost,
                avg_usage_per_day,
                restock_lead_time,
                vendor_id,
                fecha_registro
            FROM inventario
            WHERE id = ?
            LIMIT 1
            ''',
            (record_id,)
        ).fetchone()

    if not row:
        return None

    return {
        'ID': str(row['id']),
        'Date': row['fecha'] or '',
        'Item_ID': row['item_id'] or '',
        'Item_Type': row['item_type'] or '',
        'Item_Name': row['item_name'] or '',
        'Current_Stock': row['current_stock'] or 0,
        'Min_Required': row['min_required'] or 0,
        'Max_Capacity': row['max_capacity'] or 0,
        'Unit_Cost': row['unit_cost'] or 0,
        'Avg_Usage_Per_Day': row['avg_usage_per_day'] or 0,
        'Restock_Lead_Time': row['restock_lead_time'] or 0,
        'Vendor_ID': row['vendor_id'] or '',
        'Fecha_Registro': row['fecha_registro'] or ''
    }


def update_inventory(record_id: int, payload: dict) -> dict | None:
    is_valid, validation_error, normalized = validate_inventory_payload(payload)
    if not is_valid:
        raise ValueError(validation_error)

    with get_inventory_connection() as conn:
        cursor = conn.execute(
            '''
            UPDATE inventario
            SET
                fecha = ?,
                item_id = ?,
                item_type = ?,
                item_name = ?,
                current_stock = ?,
                min_required = ?,
                max_capacity = ?,
                unit_cost = ?,
                avg_usage_per_day = ?,
                restock_lead_time = ?,
                vendor_id = ?
            WHERE id = ?
            ''',
            (
                normalized['Date'],
                normalized['Item_ID'],
                normalized['Item_Type'],
                normalized['Item_Name'],
                normalized['Current_Stock'],
                normalized['Min_Required'],
                normalized['Max_Capacity'],
                normalized['Unit_Cost'],
                normalized['Avg_Usage_Per_Day'],
                normalized['Restock_Lead_Time'],
                normalized['Vendor_ID'],
                record_id
            )
        )
        conn.commit()

        if cursor.rowcount == 0:
            return None

    return get_inventory_by_id(record_id)


def delete_inventory(record_id: int) -> bool:
    with get_inventory_connection() as conn:
        cursor = conn.execute('DELETE FROM inventario WHERE id = ?', (record_id,))
        conn.commit()
        return cursor.rowcount > 0


def insert_user(payload: dict) -> dict:
    personal = payload.get('Personal_Necesario', [])
    personal_json = json.dumps(personal, ensure_ascii=False)
    fecha_registro = datetime.utcnow().isoformat() + 'Z'

    with get_connection() as conn:
        cursor = conn.execute(
            '''
            INSERT INTO usuarios (
                fecha_ingreso,
                fecha_alta,
                diagnostico_principal,
                procedimiento_realizado,
                tipo_habitacion,
                dias_cama,
                insumos_usados,
                equipo_usado,
                personal_necesario,
                tipo_usuario,
                nombre_completo,
                email,
                nit_cedula,
                fecha_registro
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ''',
            (
                payload.get('Fecha_Ingreso', ''),
                payload.get('Fecha_Alta', ''),
                payload.get('Diagnostico_Principal', ''),
                payload.get('Procedimiento_Realizado', ''),
                payload.get('Tipo_Habitacion', ''),
                str(payload.get('Dias_Cama', '')),
                payload.get('Insumos_Usados', ''),
                payload.get('Equipo_Usado', ''),
                personal_json,
                payload.get('Tipo_Usuario', ''),
                payload.get('Nombre_Completo', ''),
                payload.get('Email', ''),
                payload.get('NIT_Cedula', ''),
                fecha_registro
            )
        )
        conn.commit()

        inserted_id = cursor.lastrowid

    return {
        'ID_Paciente': str(inserted_id),
        'Fecha_Ingreso': payload.get('Fecha_Ingreso', ''),
        'Fecha_Alta': payload.get('Fecha_Alta', ''),
        'Diagnostico_Principal': payload.get('Diagnostico_Principal', ''),
        'Procedimiento_Realizado': payload.get('Procedimiento_Realizado', ''),
        'Tipo_Habitacion': payload.get('Tipo_Habitacion', ''),
        'Dias_Cama': str(payload.get('Dias_Cama', '')),
        'Insumos_Usados': payload.get('Insumos_Usados', ''),
        'Equipo_Usado': payload.get('Equipo_Usado', ''),
        'Personal_Necesario': personal,
        'Tipo_Usuario': payload.get('Tipo_Usuario', ''),
        'Nombre_Completo': payload.get('Nombre_Completo', ''),
        'Email': payload.get('Email', ''),
        'NIT_Cedula': payload.get('NIT_Cedula', ''),
        'Fecha_Registro': fecha_registro
    }


def find_duplicate_user(conn: sqlite3.Connection, nombre: str, nit: str) -> str | None:
    nombre_norm = str(nombre or '').strip().lower()
    nit_norm = str(nit or '').strip()
    if not nombre_norm or not nit_norm:
        return None

    row = conn.execute(
        '''
        SELECT id
        FROM usuarios
        WHERE lower(trim(nombre_completo)) = ?
          AND trim(nit_cedula) = ?
        LIMIT 1
        ''',
        (nombre_norm, nit_norm)
    ).fetchone()
    return str(row['id']) if row else None


def find_duplicate_user_excluding_id(conn: sqlite3.Connection, nombre: str, nit: str, user_id: int) -> str | None:
    nombre_norm = str(nombre or '').strip().lower()
    nit_norm = str(nit or '').strip()
    if not nombre_norm or not nit_norm:
        return None

    row = conn.execute(
        '''
        SELECT id
        FROM usuarios
        WHERE lower(trim(nombre_completo)) = ?
          AND trim(nit_cedula) = ?
          AND id <> ?
        LIMIT 1
        ''',
        (nombre_norm, nit_norm, user_id)
    ).fetchone()
    return str(row['id']) if row else None


def insert_users_batch(records: list[dict]) -> tuple[list[dict], list[dict]]:
    created: list[dict] = []
    skipped: list[dict] = []
    with get_connection() as conn:
        cursor = conn.cursor()
        cursor.execute('BEGIN')
        try:
            for payload in records:
                existing_id = find_duplicate_user(
                    conn,
                    payload.get('Nombre_Completo', ''),
                    payload.get('NIT_Cedula', '')
                )
                if existing_id:
                    skipped.append(
                        {
                            'ID_Paciente': existing_id,
                            'Nombre_Completo': payload.get('Nombre_Completo', ''),
                            'NIT_Cedula': payload.get('NIT_Cedula', '')
                        }
                    )
                    continue

                personal = payload.get('Personal_Necesario', [])
                personal_json = json.dumps(personal, ensure_ascii=False)
                fecha_registro = datetime.utcnow().isoformat() + 'Z'

                cursor.execute(
                    '''
                    INSERT INTO usuarios (
                        fecha_ingreso,
                        fecha_alta,
                        diagnostico_principal,
                        procedimiento_realizado,
                        tipo_habitacion,
                        dias_cama,
                        insumos_usados,
                        equipo_usado,
                        personal_necesario,
                        tipo_usuario,
                        nombre_completo,
                        email,
                        nit_cedula,
                        fecha_registro
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    ''',
                    (
                        payload.get('Fecha_Ingreso', ''),
                        payload.get('Fecha_Alta', ''),
                        payload.get('Diagnostico_Principal', ''),
                        payload.get('Procedimiento_Realizado', ''),
                        payload.get('Tipo_Habitacion', ''),
                        str(payload.get('Dias_Cama', '')),
                        payload.get('Insumos_Usados', ''),
                        payload.get('Equipo_Usado', ''),
                        personal_json,
                        payload.get('Tipo_Usuario', ''),
                        payload.get('Nombre_Completo', ''),
                        payload.get('Email', ''),
                        payload.get('NIT_Cedula', ''),
                        fecha_registro
                    )
                )

                created.append(
                    {
                        'ID_Paciente': str(cursor.lastrowid),
                        'Fecha_Ingreso': payload.get('Fecha_Ingreso', ''),
                        'Fecha_Alta': payload.get('Fecha_Alta', ''),
                        'Diagnostico_Principal': payload.get('Diagnostico_Principal', ''),
                        'Procedimiento_Realizado': payload.get('Procedimiento_Realizado', ''),
                        'Tipo_Habitacion': payload.get('Tipo_Habitacion', ''),
                        'Dias_Cama': str(payload.get('Dias_Cama', '')),
                        'Insumos_Usados': payload.get('Insumos_Usados', ''),
                        'Equipo_Usado': payload.get('Equipo_Usado', ''),
                        'Personal_Necesario': personal,
                        'Tipo_Usuario': payload.get('Tipo_Usuario', ''),
                        'Nombre_Completo': payload.get('Nombre_Completo', ''),
                        'Email': payload.get('Email', ''),
                        'NIT_Cedula': payload.get('NIT_Cedula', ''),
                        'Fecha_Registro': fecha_registro
                    }
                )

            conn.commit()
        except Exception:
            conn.rollback()
            raise

    return created, skipped


def list_users() -> list:
    with get_connection() as conn:
        rows = conn.execute(
            '''
            SELECT
                id,
                fecha_ingreso,
                fecha_alta,
                diagnostico_principal,
                procedimiento_realizado,
                tipo_habitacion,
                dias_cama,
                insumos_usados,
                equipo_usado,
                personal_necesario,
                tipo_usuario,
                nombre_completo,
                email,
                nit_cedula,
                fecha_registro
            FROM usuarios
            ORDER BY id DESC
            '''
        ).fetchall()

    result = []
    for row in rows:
        personal_raw = row['personal_necesario'] or '[]'
        try:
            personal = json.loads(personal_raw)
        except json.JSONDecodeError:
            personal = []

        result.append(
            {
                'ID_Paciente': str(row['id']),
                'Fecha_Ingreso': row['fecha_ingreso'] or '',
                'Fecha_Alta': row['fecha_alta'] or '',
                'Diagnostico_Principal': row['diagnostico_principal'] or '',
                'Procedimiento_Realizado': row['procedimiento_realizado'] or '',
                'Tipo_Habitacion': row['tipo_habitacion'] or '',
                'Dias_Cama': row['dias_cama'] or '',
                'Insumos_Usados': row['insumos_usados'] or '',
                'Equipo_Usado': row['equipo_usado'] or '',
                'Personal_Necesario': personal,
                'Tipo_Usuario': row['tipo_usuario'] or '',
                'Nombre_Completo': row['nombre_completo'] or '',
                'Email': row['email'] or '',
                'NIT_Cedula': row['nit_cedula'] or '',
                'Fecha_Registro': row['fecha_registro'] or ''
            }
        )

    return result


def get_user_by_id(user_id: int) -> dict | None:
    with get_connection() as conn:
        row = conn.execute(
            '''
            SELECT
                id,
                fecha_ingreso,
                fecha_alta,
                diagnostico_principal,
                procedimiento_realizado,
                tipo_habitacion,
                dias_cama,
                insumos_usados,
                equipo_usado,
                personal_necesario,
                tipo_usuario,
                nombre_completo,
                email,
                nit_cedula,
                fecha_registro
            FROM usuarios
            WHERE id = ?
            LIMIT 1
            ''',
            (user_id,)
        ).fetchone()

    if not row:
        return None

    personal_raw = row['personal_necesario'] or '[]'
    try:
        personal = json.loads(personal_raw)
    except json.JSONDecodeError:
        personal = []

    return {
        'ID_Paciente': str(row['id']),
        'Fecha_Ingreso': row['fecha_ingreso'] or '',
        'Fecha_Alta': row['fecha_alta'] or '',
        'Diagnostico_Principal': row['diagnostico_principal'] or '',
        'Procedimiento_Realizado': row['procedimiento_realizado'] or '',
        'Tipo_Habitacion': row['tipo_habitacion'] or '',
        'Dias_Cama': row['dias_cama'] or '',
        'Insumos_Usados': row['insumos_usados'] or '',
        'Equipo_Usado': row['equipo_usado'] or '',
        'Personal_Necesario': personal,
        'Tipo_Usuario': row['tipo_usuario'] or '',
        'Nombre_Completo': row['nombre_completo'] or '',
        'Email': row['email'] or '',
        'NIT_Cedula': row['nit_cedula'] or '',
        'Fecha_Registro': row['fecha_registro'] or ''
    }


def update_user(user_id: int, payload: dict) -> dict | None:
    is_valid, validation_error = validate_payload(payload, strict=True)
    if not is_valid:
        raise ValueError(validation_error)

    with get_connection() as conn:
        duplicate_id = find_duplicate_user_excluding_id(
            conn,
            payload.get('Nombre_Completo', ''),
            payload.get('NIT_Cedula', ''),
            user_id
        )
        if duplicate_id:
            raise RuntimeError('Usuario ya está registrado')

        personal = payload.get('Personal_Necesario', [])
        personal_json = json.dumps(personal, ensure_ascii=False)
        cursor = conn.execute(
            '''
            UPDATE usuarios
            SET
                fecha_ingreso = ?,
                fecha_alta = ?,
                diagnostico_principal = ?,
                procedimiento_realizado = ?,
                tipo_habitacion = ?,
                dias_cama = ?,
                insumos_usados = ?,
                equipo_usado = ?,
                personal_necesario = ?,
                tipo_usuario = ?,
                nombre_completo = ?,
                email = ?,
                nit_cedula = ?
            WHERE id = ?
            ''',
            (
                payload.get('Fecha_Ingreso', ''),
                payload.get('Fecha_Alta', ''),
                payload.get('Diagnostico_Principal', ''),
                payload.get('Procedimiento_Realizado', ''),
                payload.get('Tipo_Habitacion', ''),
                str(payload.get('Dias_Cama', '')),
                payload.get('Insumos_Usados', ''),
                payload.get('Equipo_Usado', ''),
                personal_json,
                payload.get('Tipo_Usuario', ''),
                payload.get('Nombre_Completo', ''),
                payload.get('Email', ''),
                payload.get('NIT_Cedula', ''),
                user_id
            )
        )
        conn.commit()
        if cursor.rowcount == 0:
            return None

    return get_user_by_id(user_id)


def delete_user(user_id: int) -> bool:
    with get_connection() as conn:
        cursor = conn.execute('DELETE FROM usuarios WHERE id = ?', (user_id,))
        conn.commit()
        return cursor.rowcount > 0


def has_blank(value) -> bool:
    if isinstance(value, str):
        return value.strip() == ''
    if value is None:
        return True
    return False


def validate_payload(payload: dict, strict: bool = True) -> tuple[bool, str]:
    required_fields = [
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
    ]

    for field in required_fields:
        if has_blank(payload.get(field)):
            return False, f'Campo obligatorio vacío: {field}'

    if strict:
        email = str(payload.get('Email', '')).strip()
        if not re.match(r'^[^\s@]+@[^\s@]+\.[^\s@]+$', email):
            return False, 'Email inválido'

        try:
            fecha_ingreso = datetime.strptime(str(payload.get('Fecha_Ingreso', '')), '%Y-%m-%d')
            fecha_alta = datetime.strptime(str(payload.get('Fecha_Alta', '')), '%Y-%m-%d')
        except ValueError:
            return False, 'Formato de fecha inválido (use YYYY-MM-DD)'

        if fecha_ingreso >= fecha_alta:
            return False, 'Fecha_Ingreso debe ser menor a Fecha_Alta'

        dias_cama_raw = str(payload.get('Dias_Cama', '')).strip()
        if not dias_cama_raw.isdigit():
            return False, 'Dias_Cama debe ser numérico entero'

        dias_cama = int(dias_cama_raw)
        diff_days = (fecha_alta - fecha_ingreso).days
        if dias_cama > diff_days:
            return False, f'Dias_Cama no puede ser mayor a {diff_days}'

        personal = payload.get('Personal_Necesario')
        if not isinstance(personal, list) or len(personal) == 0:
            return False, 'Campo obligatorio vacío: Personal_Necesario'

        for item in personal:
            if not isinstance(item, dict):
                return False, 'Personal_Necesario inválido'
            category = item.get('category', '')
            quantity = item.get('quantity', 0)
            if has_blank(category):
                return False, 'Personal_Necesario inválido: category vacío'
            if not isinstance(quantity, int) or quantity < 1:
                return False, 'Personal_Necesario inválido: quantity debe ser entero >= 1'
    else:
        # Modo permisivo para importación masiva: no validar formatos ni reglas cruzadas.
        personal = payload.get('Personal_Necesario', [])
        if personal is not None and not isinstance(personal, list):
            return False, 'Personal_Necesario inválido (debe ser lista)'

    return True, ''


class LHRequestHandler(SimpleHTTPRequestHandler):
    def _parse_json_body(self) -> tuple[bool, dict | None]:
        try:
            content_length = int(self.headers.get('Content-Length', '0'))
            body = self.rfile.read(content_length).decode('utf-8')
            payload = json.loads(body) if body else {}
            return True, payload
        except (ValueError, json.JSONDecodeError):
            self._send_json(400, {'ok': False, 'error': 'JSON inválido'})
            return False, None

    def _send_json(self, status_code: int, payload: dict) -> None:
        response = json.dumps(payload, ensure_ascii=False).encode('utf-8')
        self.send_response(status_code)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(response)))
        self.end_headers()
        self.wfile.write(response)

    def do_OPTIONS(self):
        self.send_response(204)
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type')
        self.end_headers()

    def do_GET(self):
        if self.path == '/api/usuarios':
            records = list_users()
            self._send_json(200, {'ok': True, 'records': records})
            return

        if self.path == '/api/inventario':
            records = list_inventory()
            self._send_json(200, {'ok': True, 'records': records, 'total_productos': len(records)})
            return

        super().do_GET()

    def end_headers(self):
        self.send_header('Access-Control-Allow-Origin', '*')
        super().end_headers()

    def do_POST(self):
        if self.path not in ('/api/usuarios', '/api/usuarios/import', '/api/inventario/import'):
            self._send_json(404, {'ok': False, 'error': 'Ruta no encontrada'})
            return

        ok, payload = self._parse_json_body()
        if not ok:
            return

        if self.path == '/api/usuarios':
            is_valid, validation_error = validate_payload(payload, strict=True)
            if not is_valid:
                self._send_json(400, {'ok': False, 'error': validation_error})
                return

            with get_connection() as conn:
                existing_id = find_duplicate_user(
                    conn,
                    payload.get('Nombre_Completo', ''),
                    payload.get('NIT_Cedula', '')
                )

            if existing_id:
                self._send_json(409, {
                    'ok': False,
                    'error': 'Usuario ya está registrado',
                    'duplicate': {
                        'ID_Paciente': existing_id,
                        'Nombre_Completo': payload.get('Nombre_Completo', ''),
                        'NIT_Cedula': payload.get('NIT_Cedula', '')
                    }
                })
                return

            record = insert_user(payload)

            self._send_json(201, {
                'ok': True,
                'message': 'Cliente registrado correctamente',
                'record': record
            })
            return

        if self.path == '/api/inventario/import':
            records = payload.get('records') if isinstance(payload, dict) else None
            if not isinstance(records, list) or len(records) == 0:
                self._send_json(400, {'ok': False, 'error': 'Se requiere un arreglo no vacío en records'})
                return

            normalized_records: list[dict] = []
            for index, item in enumerate(records, start=1):
                is_valid, validation_error, normalized = validate_inventory_payload(item)
                if not is_valid:
                    self._send_json(400, {'ok': False, 'error': f'Registro #{index}: {validation_error}'})
                    return
                normalized_records.append(normalized)

            created = replace_inventory(normalized_records)
            self._send_json(201, {
                'ok': True,
                'message': f'{len(created)} productos importados correctamente',
                'records': created,
                'total_productos': len(created)
            })
            return

        records = payload.get('records') if isinstance(payload, dict) else None
        if not isinstance(records, list) or len(records) == 0:
            self._send_json(400, {'ok': False, 'error': 'Se requiere un arreglo no vacío en records'})
            return

        for index, item in enumerate(records, start=1):
            if not isinstance(item, dict):
                self._send_json(400, {'ok': False, 'error': f'Registro #{index} inválido'})
                return

            is_valid, validation_error = validate_payload(item, strict=False)
            if not is_valid:
                self._send_json(400, {'ok': False, 'error': f'Registro #{index}: {validation_error}'})
                return

        created, skipped = insert_users_batch(records)
        self._send_json(201, {
            'ok': True,
            'message': f'{len(created)} clientes importados correctamente',
            'records': created,
            'skipped': skipped
        })

    def do_PUT(self):
        user_match = re.match(r'^/api/usuarios/(\d+)$', self.path)
        inventory_match = re.match(r'^/api/inventario/(\d+)$', self.path)

        if not user_match and not inventory_match:
            self._send_json(404, {'ok': False, 'error': 'Ruta no encontrada'})
            return

        ok, payload = self._parse_json_body()
        if not ok:
            return

        if user_match:
            user_id = int(user_match.group(1))
            try:
                record = update_user(user_id, payload)
            except ValueError as err:
                self._send_json(400, {'ok': False, 'error': str(err)})
                return
            except RuntimeError as err:
                self._send_json(409, {'ok': False, 'error': str(err)})
                return

            if not record:
                self._send_json(404, {'ok': False, 'error': 'Usuario no encontrado'})
                return

            self._send_json(200, {'ok': True, 'message': 'Usuario actualizado', 'record': record})
            return

        inventory_id = int(inventory_match.group(1))
        try:
            record = update_inventory(inventory_id, payload)
        except ValueError as err:
            self._send_json(400, {'ok': False, 'error': str(err)})
            return

        if not record:
            self._send_json(404, {'ok': False, 'error': 'Registro de inventario no encontrado'})
            return

        self._send_json(200, {'ok': True, 'message': 'Registro de inventario actualizado', 'record': record})

    def do_DELETE(self):
        user_match = re.match(r'^/api/usuarios/(\d+)$', self.path)
        inventory_match = re.match(r'^/api/inventario/(\d+)$', self.path)

        if not user_match and not inventory_match:
            self._send_json(404, {'ok': False, 'error': 'Ruta no encontrada'})
            return

        if user_match:
            user_id = int(user_match.group(1))
            deleted = delete_user(user_id)
            if not deleted:
                self._send_json(404, {'ok': False, 'error': 'Usuario no encontrado'})
                return
            self._send_json(200, {'ok': True, 'message': 'Usuario eliminado'})
            return

        inventory_id = int(inventory_match.group(1))
        deleted = delete_inventory(inventory_id)
        if not deleted:
            self._send_json(404, {'ok': False, 'error': 'Registro de inventario no encontrado'})
            return
        self._send_json(200, {'ok': True, 'message': 'Registro de inventario eliminado'})


if __name__ == '__main__':
    init_db()
    init_inventory_db()
    port = 8755
    server = ThreadingHTTPServer(('0.0.0.0', port), LHRequestHandler)
    print(f'Serving LH Connect on http://localhost:{port}')
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()
