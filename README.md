# CrediGest — Gestión de Créditos Personales (Mobile-First)

Aplicación full-stack construida con **Next.js 16 (App Router)**, **TypeScript**, **Tailwind CSS v4** y **Drizzle ORM**, diseñada con esquema SQL portable para **MariaDB** y **PostgreSQL**.

---

## Requisitos previos

- **Node.js 20 LTS** o superior (`node -v`)
- **npm 10+** (`npm -v`)
- **Docker Desktop** (recomendado para levantar la base de datos en 1 comando) — o una instancia local de PostgreSQL / MariaDB.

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
DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:5432/app_db
AUTH_SECRET=mi-clave-secreta-local-super-segura-2026
```

### 3. Levantar la base de datos local

Si tenés **Docker**:

```bash
docker compose up -d
```

Si usás **PostgreSQL instalado localmente** sin Docker, creá la base `app_db` y ajustá usuario/contraseña en `.env` y `drizzle.config.json`.

### 4. Crear las tablas con Drizzle

```bash
npx drizzle-kit push
```

### 5. Iniciar el servidor de desarrollo

```bash
npm run dev
```

Abrí **http://localhost:3000** en tu navegador.
Al abrir la aplicación por primera vez, el sistema ejecuta automáticamente el **seed de datos demo** (usuarios, 4 líneas en USD/VES/ARS, clientes, créditos y cuotas con mora).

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

## Opción B — Correr con MariaDB en local

El esquema de datos fue diseñado sin tipos exclusivos (sin JSONB ni arrays ni enums propietarios, y usando `DECIMAL(14,2)` para montos y `DECIMAL(8,4)` para tasas).

1. **Levantar MariaDB 11 con Docker** (carga automáticamente `db/mariadb.sql` al iniciar):

```bash
docker compose --profile mariadb up -d mariadb
```

*(O importá manualmente `db/mariadb.sql` en tu servidor MariaDB / XAMPP / HeidiSQL / DBeaver).*

2. **Instalar el driver MySQL/MariaDB**:

```bash
npm install mysql2
```

3. **Actualizar conexión y dialecto**:
   - En `.env`: `DATABASE_URL=mysql://credigest:credigest_password@127.0.0.1:3306/app_db`
   - En `drizzle.config.json`: cambiar `"dialect": "mysql"` y la URL a `mysql://...`
   - En `src/db/index.ts`: usar `drizzle` de `drizzle-orm/mysql2` con `mysql.createPool(process.env.DATABASE_URL)`
   - En `src/db/schema.ts`: cambiar los constructores de `drizzle-orm/pg-core` (`pgTable`, `serial`) a sus equivalentes directos de `drizzle-orm/mysql-core` (`mysqlTable`, `serial` / `int().autoincrement()`). Nota: en MariaDB los `insert` no usan `.returning()`, sino `$returningId()`.

---

## Modo Producción en local

Si querés probar el build optimizado de producción en tu máquina:

```bash
npm run build
npm run start
```

La aplicación quedará disponible en **http://localhost:3000**.
