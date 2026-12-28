# CrediGest — Gestión de Créditos Personales (Mobile-First)

Aplicación full-stack construida con **Next.js 16 (App Router)**, **TypeScript**, **Tailwind CSS v4**, **Drizzle ORM** y **MariaDB**.

---

## Requisitos previos

- **Node.js 20 LTS** o superior (`node -v`)
- **npm 10+** (`npm -v`)
- **Docker Compose** (recomendado para levantar MariaDB en un comando) — o una instancia local de MariaDB.

---

## Opción A — Arranque rápido en local (tal como viene configurado)

### 1. Instalar dependencias

```bash
npm install
```

### 2. Configurar variables de entorno

Copiá el archivo `.env.example` a `.env` (si aún no existe):

```bash
cp .env.example .env
```

*(En Windows PowerShell: `Copy-Item .env.example .env`)*

Verificá que `.env` tenga:

```env
DATABASE_URL=mysql://credigest:credigest_password@127.0.0.1:3306/app_db
AUTH_SECRET=replace-this-with-a-long-random-secret
```

### 3. Levantar la base de datos local

El servicio predeterminado de Docker Compose levanta **MariaDB 11.4**:

```bash
docker compose up -d
```

Para otra instancia MariaDB, actualizá `DATABASE_URL` en `.env` y la URL de conexión en `drizzle.config.json`.

### 4. Crear las tablas con Drizzle

```bash
npx drizzle-kit migrate
```

### 5. Iniciar el servidor de desarrollo

```bash
npm run dev
```

Abrí **http://localhost:3000** en tu navegador.
Al abrir la aplicación por primera vez, el sistema ejecuta el **seed demo** si la base está vacía. Incluye líneas de efectivo y una línea de financiación de celulares con productos.

---

## Probar desde tu celular en la misma red Wi-Fi (Mobile-First)

1. Averiguá la IP local de tu PC (por ejemplo `192.168.1.45` con `ipconfig` en Windows o `ip a` / `ifconfig` en Linux/Mac).
2. Arrancá Next.js escuchando en todas las interfaces:

```bash
npx next dev -H 0.0.0.0 -p 3000
```

3. Desde el navegador de tu teléfono (conectado al mismo Wi-Fi) entrá a `http://TU_IP_LOCAL:3000`. Las cookies de sesión están configuradas para funcionar automáticamente en IPs de red privada (`192.168.x.x`, `10.x.x.x`).

---

## Usuarios Demo incluidos

Podés usar los botones de **Acceso rápido en 1 clic** en la pantalla inicial o ingresar manualmente:

| Perfil | Email | Contraseña | Permisos |
| :--- | :--- | :--- | :--- |
| **Asesor Comercial** | `asesor@demo.com` | `asesor123` | Acceso total: dashboard, CRUD de líneas, CRUD de clientes, aprobar/rechazar créditos, registrar pagos y gestión de mora |
| **Cliente Final** | `cliente@demo.com` | `cliente123` | Solicitar créditos a su propio nombre, ver el estado de sus solicitudes/cuotas y usar el simulador |

---

## Cambios de esquema

El esquema vive en `src/db/schema.ts` y las migraciones SQL versionadas en `drizzle/`. Para generar una migración nueva:

```bash
npx drizzle-kit generate --name descripcion_del_cambio
```

Aplicá las migraciones con `npx drizzle-kit migrate`. Las líneas existentes conservan sus días configurados y se consideran mensuales; las nuevas permiten frecuencia mensual o quincenal, mínimo configurable hasta el primer vencimiento y días de gracia.

Los créditos guardan snapshots de frecuencia, tasas y gracia. Para cuotas quincenales se usa la TEM configurada en cada período; las mensuales mantienen la TEA efectiva convertida a mensual. Los punitorios son simples sobre el saldo base impago y no se capitalizan. Los pagos se aplican primero a punitorios, después a la cuota y luego a las cuotas siguientes; los perdones parciales o totales quedan auditados por usuario, fecha y nota.

Las pruebas de calendario y cobranza usan funciones puras, sin conexión a la base:

```bash
npm test
```

---

## Modo Producción en local

Si querés probar el build optimizado de producción en tu máquina:

```bash
npm run build
npm run start
```

La aplicación quedará disponible en **http://localhost:3000**.
