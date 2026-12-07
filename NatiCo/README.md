# NatiCo · Software de natilleras

Plataforma para administrar natilleras: ahorros, préstamos con interés, rifas y pollas.
Diseño monocromático **Glass & Island** (blanco y negro).

| Capa | Tecnología | Despliegue |
|---|---|---|
| Frontend | React 18 + Vite + Bootstrap 5 + lucide-react | Vercel |
| Backend | FastAPI + SQLAlchemy (async) + JWT + bcrypt | Render |
| Base de datos | PostgreSQL | Neon |

## Roles

- **SuperAdmin** (programador): métricas globales (capital consolidado, natilleras, administradores, socios); registra, suspende y activa administradores, cada uno con su natillera y código permanente.
- **Administrador**: código y plazo de ingreso, abonos y descuentos (motivo obligatorio), ranking con participación, préstamos (interés + capital), eventos, rifas y pollas (números, pagos, ganador).
- **Socio**: se registra con el código de su natillera; ve su ahorro neto, préstamos, intereses pagados, datos bancarios, historial y puede sumar a sus ahorros el premio que gane.

## Espacio para el logo

Copia tu archivo en `frontend/public/logo.png`. Mientras no exista, se muestra un recuadro punteado con un ícono en la barra flotante y en la pantalla de acceso. Para otra ruta o formato (`/logo.svg`), edita `LOGO_SRC` en `frontend/src/components/common/LogoSlot.jsx`.

## Puesta en marcha local

### 1. Base de datos (Neon)
1. Crea un proyecto en [neon.tech](https://neon.tech) y copia la cadena de conexión.
2. En **SQL Editor** pega y ejecuta `backend/schema_neon.sql` (una sola vez).

### 2. Backend
```bash
cd backend
python -m venv .venv && source .venv/bin/activate      # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env                                   # edita DATABASE_URL y las claves
uvicorn app.main:app --reload --port 8000
```
Al arrancar se crea el SuperAdmin inicial con `SUPERADMIN_USERNAME` / `SUPERADMIN_PASSWORD` (si aún no existe uno). Documentación interactiva: http://localhost:8000/docs

### 3. Frontend
```bash
cd frontend
npm install
cp .env.example .env        # VITE_API_URL=http://localhost:8000
npm run dev                 # http://localhost:5173
```

### 4. Pruebas del backend
Usa una base de **pruebas** (las tablas se vacían):
```bash
cd backend
export DATABASE_URL=postgresql://... SUPERADMIN_USERNAME=@superadmin SUPERADMIN_PASSWORD=Clave12345
pip install pytest httpx
pytest -q
```

## Despliegue

- **Render** (backend): `render.yaml` ya define el servicio. Variables: `DATABASE_URL` (Neon), `JWT_SECRET_KEY`, `CORS_ORIGINS` (URL de Vercel), `SUPERADMIN_PASSWORD`. Comando de inicio: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`.
- **Vercel** (frontend): directorio raíz `frontend`, framework Vite. Variable `VITE_API_URL` = URL pública de Render. `vercel.json` ya incluye la reescritura para el enrutado SPA.

> El plan gratuito de Render duerme el servicio; la primera petición puede tardar ~30 s.

## Reglas de negocio

- **Ahorro neto** = abonos + premios − descuentos. Un descuento no puede superar el ahorro neto del socio.
- **Abono**: requiere fecha/hora y método (efectivo o transferencia). **Descuento**: requiere motivo (mín. 5 caracteres).
- **Préstamo**: la tasa (%) se aplica por periodo sobre el capital pendiente. Cada abono cubre primero el interés del periodo y el resto amortiza capital; al llegar a 0 queda **Pagado**. No se admiten abonos mayores a capital + interés.
- **Ingreso de socios**: el registro valida el código permanente y que la fecha esté dentro del plazo (sin fecha = abierto).
- **Rifas/pollas**: el ganador debe tener la boleta pagada. El premio solo lo puede sumar a sus ahorros el propio ganador, una sola vez.
- **Recuperar contraseña**: cédula + fecha de expedición → token de 10 min → nueva contraseña (con límite de intentos).
- **Usuarios**: siempre `@minúsculas`; el registro ofrece sugerencias automáticas y verifica disponibilidad.

## Estructura
```
natico/
├── backend/   app/{core,models,schemas,routers,services}, schema_neon.sql, tests/
├── frontend/  src/{api,components,context,pages,styles,utils}
└── render.yaml
```
