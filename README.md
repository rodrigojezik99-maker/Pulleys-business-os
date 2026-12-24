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
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | Front y servidor | Clave pública VAPID para las notificaciones push (`npx web-push generate-vapid-keys`) |
| `VAPID_PRIVATE_KEY` | Solo servidor | Clave privada VAPID (par de la anterior). Si se cambia el par, cada persona tiene que volver a activar las notificaciones |
| `CRON_SECRET` | Solo servidor | Texto largo al azar. Tiene que ser igual al secreto `push_cron_secret` de Supabase Vault |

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

## Mensajes de Instagram en el Inbox

1. Meta avisa cada mensaje a `/api/instagram/webhook` (campo `messages`). La ruta valida la firma con `META_APP_SECRET`
   y guarda con `ig_store_messages()`. No hace falta ninguna variable nueva: las claves del aviso salen de `IG_TOKEN_KEY`
   (si se cambia, hay que volver a conectar la cuenta y tocar **Activar mensajes**).
2. Requisitos en Meta: app publicada (modo Live), permiso `instagram_manage_messages` y, en la app de Instagram,
   "Permitir acceso a los mensajes" activado.
3. En **Inbox > Instagram**, tocar **Activar mensajes** una sola vez, desde producción. Registra la URL y suscribe la cuenta.
4. Llegan los mensajes desde ese momento; los anteriores no se importan. Se responde desde Instagram, y al responder la
   conversación pasa sola a "Atendidos".

## Notificaciones push (resumen diario a las 10:00)

1. Cada persona abre Pulleys OS desde el ícono de inicio (en iPhone es obligatorio), entra a la campanita
   (Notificaciones) y toca **Activar**. Con **Probar** confirma que llegan.
2. Todos los días a las 13:00 UTC (10:00 en Buenos Aires) `pg_cron` llama a `/api/push/diario` con `CRON_SECRET`.
   La ruta pide a `push_daily_digest()` las tareas y los seguimientos del CRM de cada persona que vencen hoy o
   están atrasados, y manda un push a cada dispositivo suscripto.
3. Secretos en Supabase Vault (una sola vez, por SQL):
   `select vault.create_secret('<CRON_SECRET>', 'push_cron_secret');`
   `select vault.create_secret('https://<dominio>', 'push_app_url');`

## Conector de Claude (MCP)

Cada integrante conecta Pulleys OS a su propia cuenta de Claude y le pide cosas por texto o por voz. Claude entra con el
usuario de esa persona: lo que crea queda a su nombre en el historial.

| Herramienta | Qué hace |
|---|---|
| `listar_tareas`, `crear_tarea` | Tareas abiertas por persona, estado o vencimiento; crear con responsable, prioridad y fecha |
| `listar_ideas`, `anotar_idea` | Notas sin procesar del Inbox; anotar una nueva |
| `buscar_gimnasios`, `ver_gimnasio`, `seguimientos_crm` | CRM, solo lectura |
| `ver_calendario_instagram` | Publicaciones planificadas por fecha y estado, solo lectura |

No edita, borra ni publica nada, y no ve finanzas, objetivos ni mensajes de Instagram. El límite está dos veces: esas herramientas no existen, y la
base rechaza el resto a cualquier token emitido para Claude (políticas `oauth: …`, migración `20261224000024`). Una tabla nueva
creada con `setup_business_table()` nace cerrada; para abrirla: `select public.limit_oauth_access('tabla', '{select}')`.

Activación (una sola vez, en este orden):

1. Aplicar la migración `20261224000024_mcp_oauth.sql`. Siempre antes del paso 3: sin ella, el token de Claude podría todo.
2. Publicar la app.
3. Supabase > Authentication > OAuth Server: activar el servidor, **Authorization Path** `/oauth/consent` y permitir el registro
   dinámico de clientes. El Site URL tiene que ser el dominio de producción.

Para conectarse, cada persona: Claude > Personalizar > Conectores > Agregar conector personalizado, con la URL
`https://<dominio>/api/mcp`, iniciar sesión en Pulleys OS y tocar **Permitir**. Se corta desde Configuración > Sesiones.

El acceso solo se entrega a `https://claude.ai/api/mcp/auth_callback`; cualquier otro programa que lo pida queda bloqueado.
