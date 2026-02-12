import json
import sqlite3
import re
from datetime import datetime
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
DB_FILE = BASE_DIR / 'data' / 'usuarios.db'


def get_connection() -> sqlite3.Connection:
    DB_FILE.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(DB_FILE)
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
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type')
        self.end_headers()

    def do_GET(self):
        if self.path == '/api/usuarios':
            records = list_users()
            self._send_json(200, {'ok': True, 'records': records})
            return

        super().do_GET()

    def end_headers(self):
        self.send_header('Access-Control-Allow-Origin', '*')
        super().end_headers()

    def do_POST(self):
        if self.path not in ('/api/usuarios', '/api/usuarios/import'):
            self._send_json(404, {'ok': False, 'error': 'Ruta no encontrada'})
            return

        try:
            content_length = int(self.headers.get('Content-Length', '0'))
            body = self.rfile.read(content_length).decode('utf-8')
            payload = json.loads(body) if body else {}
        except (ValueError, json.JSONDecodeError):
            self._send_json(400, {'ok': False, 'error': 'JSON inválido'})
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


if __name__ == '__main__':
    init_db()
    port = 8755
    server = ThreadingHTTPServer(('0.0.0.0', port), LHRequestHandler)
    print(f'Serving LH Connect on http://localhost:{port}')
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()
