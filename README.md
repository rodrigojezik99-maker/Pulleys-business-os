# Pulleys Business OS

Centro de operaciones interno de Pulleys. Uso exclusivo de Rodra, Miguel y Felicitas.

Arquitectura aprobada: ver el documento "Pulleys Business OS: arquitectura propuesta".

## Stack

- Next.js 16 (App Router, Cache Components) + TypeScript + Tailwind CSS 4
- Supabase (`pulleys-os`, sa-east-1): Postgres con RLS, Auth, Storage
- Hosting: Vercel

## Desarrollo

```bash
cp .env.example .env.local   # completar la clave publicable
npm install
npm run dev
```

## Variables de entorno

| Variable | Dónde | Descripción |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Front y servidor | URL del proyecto Supabase |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Front y servidor | Clave publicable (`sb_publishable_...`). Es pública por diseño; los datos los protege RLS |
| `META_APP_ID` | Solo servidor | Identificador de la app "Pulleys OS" (Meta > Configuración de la app > Básica) |
| `META_APP_SECRET` | Solo servidor | Clave secreta de la app (misma pantalla) |
| `META_CONFIG_ID` | Solo servidor | ID de la configuración de Facebook Login for Business (inicio de sesión unificado de Instagram) |
| `IG_TOKEN_KEY` | Solo servidor | Texto largo al azar para cifrar el token de Instagram en la base. Si se cambia, hay que volver a conectar la cuenta |
| `INSTAGRAM_REDIRECT_URI` | Solo servidor (opcional) | URL de redireccionamiento registrada en Meta. Por defecto `https://<dominio>/api/instagram/callback` |

Las claves privadas (service role, Meta, Google, Anthropic, Higgsfield) nunca van al frontend ni al repositorio.

## Estructura

```
src/app/login               login (una sola vez por dispositivo)
src/app/(os)/...            rutas de cada módulo
src/modules/<módulo>/       consultas, Server Actions y componentes del módulo
src/lib/supabase/           clientes server, browser y la renovación de sesión del proxy
src/proxy.ts                renueva la sesión en cada request y protege las rutas
supabase/migrations/        SQL versionado (aplicado en pulleys-os)
.github/workflows/backup.yml  backup nocturno cifrado
```

## Acceso y seguridad

- Un solo criterio de acceso: `public.is_team_member()` (perfil activo). Todas las tablas de negocio usan
  `setup_business_table()`, que activa RLS, autoría (`created_by`, `updated_by`) y auditoría (`audit_log`).
- Sesión persistente con cookies (`@supabase/ssr`); el proxy renueva el token en cada request.
- Revocación: Configuración > Sesiones (borra la sesión en `auth.sessions`) y Configuración > Usuarios
  (desactivar corta el acceso al instante).
- Registro público desactivado: los usuarios se crean por invitación desde Supabase.

## Configuración pendiente en Supabase (una sola vez)

1. Authentication > Sign In / Providers: desactivar "Allow new users to sign up".
2. Authentication > Users: invitar a Rodra, Miguel y Felicitas.
3. Authentication > URL Configuration: Site URL con el dominio de Vercel.
4. JWT expiry: 600 segundos (10 minutos), para que una revocación se aplique rápido.
