# Central Brownies — Wallet Loyalty CRM

Panel mobile-first para administrar una tarjeta de sellos en Apple Wallet y
Google Wallet.

## Requisitos

- Bun 1.3.x
- Docker Desktop o Docker Engine con Compose
- Node-compatible runtime para Next.js 16 en producción

## Desarrollo local

```bash
bun install
cp .env.example .env.local
bun run db:up
bun run db:migrate
bun run db:seed
read -s ADMIN_PASSWORD
export ADMIN_PASSWORD
bun run admin:create admin@example.com
unset ADMIN_PASSWORD
bun run brand:assets
bun run dev
```

Postgres se publica en `localhost:5434`; la URL local es:

```text
postgres://central_brownies:central_brownies@localhost:5434/central_brownies
```

Comandos útiles:

```bash
bun run db:logs
bun run db:studio
bun run db:down
bun run check
bun run lint
bun run test
bun run brand:assets
```

`brand:assets` requiere `public/brand/logo-original.png`; genera logos, iconos y
favicons con Sharp solo durante desarrollo/build de assets.

`db:reset` elimina el volumen local y todos sus datos.

## Variables de entorno

### Aplicación

| Variable         | Uso                                                            |
| ---------------- | -------------------------------------------------------------- |
| `APP_URL`        | URL pública para claims, referidos, assets y web service Apple |
| `DATABASE_URL`   | Postgres local o URL de Neon                                   |
| `SESSION_SECRET` | Firma de sesiones admin; mínimo 32 caracteres                  |
| `CRON_SECRET`    | Bearer token del cron; mínimo 32 caracteres                    |

### Google Wallet — opcionales

| Variable                               | Uso                                        |
| -------------------------------------- | ------------------------------------------ |
| `GOOGLE_WALLET_SERVICE_ACCOUNT_BASE64` | JSON completo de service account en base64 |
| `GOOGLE_WALLET_ISSUER_ID`              | Issuer ID de Google Wallet                 |
| `GOOGLE_WALLET_CLASS_SUFFIX`           | Sufijo estable de LoyaltyClass             |
| `GOOGLE_WALLET_LOGO_URL`               | URL HTTPS pública del logo                 |

Sin estas variables, el panel y Apple siguen funcionando; solo falla la emisión
Google con un error de configuración claro.

Google no puede descargar imágenes desde `localhost` ni por HTTP. En desarrollo
configura `GOOGLE_WALLET_LOGO_URL` con un CDN o un túnel HTTPS público; en Vercel
puede apuntar a `https://tu-dominio/brand/google-logo.png`.

`GOOGLE_WALLET_LOGO_URL` es opcional: si no existe, se usa automáticamente
`<APP_URL>/brand/google-logo.png`, que ya es HTTPS en Vercel. Si quedó definida
de pruebas anteriores, actualízala al asset nuevo o elimínala para usar el
fallback.

### Apple Wallet — opcionales

Apple tiene dos adaptadores alternos. La selección se resuelve en
`WalletProviderFactory`:

| Variable                    | Uso                                                  |
| --------------------------- | ---------------------------------------------------- |
| `APPLE_WALLET_PROVIDER`     | `walletwallet` o `native`; opcional                  |
| `WALLETWALLET_API_KEY`      | Key de WalletWallet; activa el adaptador por defecto |
| `WALLETWALLET_PRO_FEATURES` | Diseño completo Pro; `true` por defecto              |

Si `APPLE_WALLET_PROVIDER` no está definida, se usa WalletWallet cuando existe
`WALLETWALLET_API_KEY`; si no, se usa el adaptador nativo. Si se pide
`walletwallet` explícitamente sin key, la emisión falla con un error de
configuración claro.

#### WalletWallet

WalletWallet firma con su certificado, hospeda el web service de Apple y manda
los pushes. No requiere cuenta de Apple Developer ni el grupo de certificados
nativo. Google Wallet sigue usando el adaptador nativo; el `googleSaveUrl` de
WalletWallet se ignora.

Con `WALLETWALLET_PRO_FEATURES=true`, el pase usa el diseño completo:
`storeCard`, fondo `#141110`, logo, icono, franja ilustrada y ubicación. El
proveedor deriva el texto blanco y las etiquetas grises a partir del fondo; su
API no permite fijar el caramelo de las etiquetas.

Limitaciones del adaptador WalletWallet:

- En modo básico el pase queda `generic`, sin franja, logo ni ubicación.
- No hay webhooks de instalación; no aplica la regla del tercer dispositivo.
- La cuota es de 1,000 operaciones al mes. Cada creación y cada `PUT` que cambia
  el pase consume una. Cambiar settings actualiza todas las tarjetas reclamadas
  y cada cumpleaños activo cambia el pase, así que ambos pueden consumir cuota
  en masa. Un `PUT` idéntico no consume.
- El plan de la cuenta usada en el spike es **trial** hasta 2026-12-31. El
  `PUT` funciona hoy; después del trial, las actualizaciones requieren el plan
  Pro. Si un POST/PUT rechaza funciones Pro, la aplicación reintenta una vez
  con el body básico y muestra un aviso en `/admin`. Se puede fijar ese modo con
  `WALLETWALLET_PRO_FEATURES=false`.
- Si se alcanza la cuota, `/admin` muestra el aviso con la fecha de reset.

#### Apple Wallet nativo

| Variable                    | Uso                                  |
| --------------------------- | ------------------------------------ |
| `APPLE_PASS_CERT_BASE64`    | Certificado firmante PEM en base64   |
| `APPLE_PASS_KEY_BASE64`     | Llave privada firmante PEM en base64 |
| `APPLE_PASS_KEY_PASSPHRASE` | Passphrase de la llave, si existe    |
| `APPLE_WWDR_CERT_BASE64`    | Certificado WWDR PEM en base64       |
| `APPLE_TEAM_ID`             | Team ID del Apple Developer Program  |
| `APPLE_PASS_TYPE_ID`        | Pass Type Identifier y topic APNs    |
| `APPLE_APNS_KEY_ID`         | Key ID de APNs                       |
| `APPLE_APNS_KEY_BASE64`     | Llave `.p8` de APNs en base64        |

Sin este grupo, el adaptador nativo queda deshabilitado, pero WalletWallet y el
resto de la aplicación siguen disponibles.

## Cron de cumpleaños

`vercel.json` ejecuta diariamente:

```text
GET /api/cron/birthdays
Authorization: Bearer <CRON_SECRET>
```

Horario: `0 15 * * *`, equivalente a 09:00 en Pachuca/Mexico City (UTC-6 sin
horario estacional). El cron espera las notificaciones dentro del request para
reportar el resultado; el volumen actual es pequeño.

## Producción

### Vercel

- [ ] Conectar el repositorio sin configurar Dockerfile.
- [ ] Build command: `bun run vercel-build`.
- [ ] Configurar `APP_URL`, `SESSION_SECRET` y `CRON_SECRET`.
- [ ] Confirmar que Vercel Cron lea `vercel.json`.
- [ ] Ejecutar `admin:create` contra producción desde un entorno seguro.

### Neon

- [ ] Crear base de producción y guardar su URL pooler en `DATABASE_URL`.
- [ ] Permitir que `drizzle-kit migrate` use la URL directa derivada por config.
- [ ] Aplicar y respaldar migraciones antes de operar el panel.

### Google Wallet

- [ ] Crear issuer y autorizar la service account.
- [ ] Regenerar `public/brand/google-logo.png` desde el logo original final.
- [ ] Configurar `GOOGLE_WALLET_LOGO_URL` como
      `https://<dominio>/brand/google-logo.png` o CDN equivalente.
- [ ] Revisar y aprobar la LoyaltyClass.
- [ ] Solicitar acceso de publicación; Demo Mode muestra `[TEST ONLY]`.
- [ ] Probar guardado, updates, links, ubicación y cuota de mensajes.

### WalletWallet

- [ ] Configurar `WALLETWALLET_API_KEY` en Vercel Production y Preview.
- [ ] Dejar `APPLE_WALLET_PROVIDER` vacío o en `walletwallet`.
- [ ] Mantener `WALLETWALLET_PRO_FEATURES=true` solo mientras el plan lo cubra.
- [ ] Confirmar que el plan cubre `PUT` durante todo el periodo de operación.
- [ ] Probar instalación, actualización, anulación y push en un iPhone real.
- [ ] Vigilar la cuota mensual y la fecha de reset.
- [ ] Revisar el aviso de privacidad con el contrato de encargado de WalletWallet.

### Apple Wallet nativo

- [ ] Contratar Apple Developer Program y registrar Pass Type ID.
- [ ] Crear certificado de firma, descargar WWDR y generar llave APNs `.p8`.
- [ ] Sustituir los cuatro PNG Apple por assets finales a sus dimensiones.
- [ ] Confirmar que `APP_URL` usa HTTPS y el web service es accesible.
- [ ] Probar instalación, registro iPhone/Watch, actualización, caché y APNs en
      dispositivos reales; el simulador no registra push de pases.
- [ ] Vigilar expiración y rotación de certificados/llaves.

## Aviso de privacidad

`/privacidad` contiene un borrador LFPDPPP con campos `[COMPLETAR]`. Antes de
publicar, el responsable debe completar correo, identidad legal y revisar el
texto con asesoría profesional. El contenido del repositorio no constituye
asesoría legal.

El borrador incluye un `[COMPLETAR]` específico para WalletWallet como
encargado: recibe el nombre y el código público de la tarjeta para firmar y
actualizar el pase de Apple. Confirma el contrato, domicilio y conservación con
el proveedor antes de publicar.
