# Refugios de Silencio

El Sprint 1 implementa la base MVC, el esquema de datos, las cuentas por correo y una consulta de lugares con el número de reportes de cada uno.

El Sprint 2 incorpora el mapa navegable, registro y edición de lugares con ubicación y foto, y reportes de ruido que sus autores pueden editar o eliminar. El color del marcador resume el promedio de hasta diez mediciones recientes en dBA. Los lugares sin mediciones muestran un valor inicial de 39 dBA. Los rangos de la leyenda son categorías del proyecto para comparar lugares.

## Iniciar en Windows

Abre la carpeta del proyecto en VS Code y ejecuta estos comandos en PowerShell.

```powershell
npm.cmd ci
if (-not (Test-Path .env.local)) { Copy-Item .env.example .env.local }
npm.cmd run dev
```

Abre la URL que indique Vite. La página muestra el estado de configuración mientras `.env.local` esté vacío. Para compilar el proyecto ejecuta `npm.cmd run build`.

## Publicar en GitHub Pages

1. En el repositorio de GitHub, abre **Settings → Pages**, elige **GitHub Actions** como **Source** y guarda la configuración.
2. En **Settings → Secrets and variables → Actions → Variables**, crea las variables `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY` con los mismos valores de `.env.local`. Para usar Google Maps, añade `VITE_GOOGLE_MAPS_API_KEY` con una clave de navegador autorizada para el dominio del sitio y, si lo usas, `VITE_GOOGLE_MAPS_MAP_ID`. Conserva `.env.local` en tu equipo y usa la clave **Publishable** de Supabase.
3. En el panel de Supabase, abre **Authentication → URL Configuration**. Usa `https://santiisnz5.github.io/Quiet_Refuges/` como **Site URL** y agrega la dirección local de Vite a **Redirect URLs** para seguir probando desde tu equipo.
4. Sube los archivos a `main`. El [workflow de GitHub Pages](.github/workflows/deploy-pages.yml) compila y publica la aplicación. Consulta el enlace del sitio en la pestaña **Actions** al terminar.

## Conectar un proyecto de Supabase

1. Crea un proyecto desde el [panel de Supabase](https://supabase.com/dashboard).
2. En **SQL Editor**, ejecuta una vez el [SQL de instalación](supabase/quiet_refuges_supabase.sql) en el proyecto nuevo. El archivo crea el esquema y carga los lugares y reportes públicos incluidos.
3. En **Connect**, copia la URL del proyecto y la clave pública **Publishable** a `.env.local` en las variables `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY`. Reinicia Vite después de guardar.
4. En **Authentication → URL Configuration**, configura la URL de Vite como **Site URL** para este entorno de desarrollo. Si usas una **Site URL** distinta, agrega la URL de Vite a **Redirect URLs**. Usa el puerto que indique Vite. Para el registro, el proveedor **Email** debe estar activo.

### Confirmar el correo con un código

1. En **Authentication → Sign In / Providers → Email**, activa **Confirm email**.
2. En **Authentication → Email Templates → Confirm sign up**, guarda una plantilla que incluya `{{ .Token }}`. Puedes usar este contenido.

   ```html
   <h2>Verify your Quiet Refuges account</h2>
   <p>Enter this code in Quiet Refuges to confirm your email.</p>
   <p><strong>{{ .Token }}</strong></p>
   ```

3. Registra una cuenta desde **My account**, ingresa el código del correo y pulsa **Verify email**. Si lo necesitas, usa **Resend code** para pedir uno nuevo.

El código se genera y se verifica en Supabase Auth. El servicio de correo predeterminado de Supabase solo envía a direcciones autorizadas del equipo del proyecto. Para registrar usuarios externos, configura [SMTP personalizado](https://supabase.com/docs/guides/auth/auth-smtp). [Documentación de plantillas de correo](https://supabase.com/docs/guides/auth/auth-email-templates)

## Usar Google Maps

1. Para probar la app en local, solicita una [Maps Demo Key](https://developers.google.com/maps/documentation/javascript/demo-key). Para publicarla, [habilita Maps JavaScript API en tu proyecto de Google Cloud y configura la facturación](https://developers.google.com/maps/documentation/javascript/get-api-key).
2. Agrega `VITE_GOOGLE_MAPS_API_KEY` a `.env.local` con tu clave para navegador. En producción, restringe la clave a **Maps JavaScript API** y a los sitios web que la usarán. Para una clave estándar de desarrollo, autoriza la URL local que indique Vite.
3. Agrega `VITE_GOOGLE_MAPS_MAP_ID` si tienes un [ID de mapa de JavaScript](https://developers.google.com/maps/documentation/javascript/advanced-markers/start) para tu proyecto o un estilo personalizado. Durante las pruebas se usa `DEMO_MAP_ID` si lo dejas vacío.
4. Reinicia Vite. Al abrir la sección **Explore**, la app carga Google Maps. Si la clave está vacía o Google Maps falla al iniciar, la sección usa OpenStreetMap.

## Explorar y aportar

Con una cuenta activa, abre **Explorar** y pulsa **Añadir lugar**. Selecciona una ubicación en el mapa, guarda la ficha y abre **Ver detalles** desde el marcador. Desde allí puedes registrar una medición en dBA. En tus propios aportes aparecen los botones para editar o eliminar.

Al seleccionar una ubicación, la app consulta la dirección aproximada con [Photon](https://github.com/komoot/photon), que usa datos de [OpenStreetMap](https://www.openstreetmap.org/copyright). Si la consulta no devuelve una dirección, puedes registrar el lugar con las coordenadas seleccionadas.

Los favoritos son privados por cuenta. Cada usuario puede confirmar una vez el reporte de otra persona y retirar su confirmación. Si el autor cambia la medición, la fecha o el comentario, las confirmaciones anteriores dejan de contar.

El formulario de reportes pide el nivel en dBA y admite un comentario opcional de hasta 1000 caracteres. La fecha se registra al guardar.

## Administrar el proyecto

La ruta `/admin/` ofrece gestión de usuarios, lugares y reportes. Después de instalar el esquema, despliega `supabase/functions/admin-api/index.ts` como la Edge Function `admin-api` con verificación JWT habilitada y sigue [los pasos para asignar el rol](supabase/admin-setup.md) a un correo registrado y confirmado. La función protege las operaciones privilegiadas en el servidor. La clave `service_role` permanece en Supabase y nunca forma parte de la aplicación web.

`src/models` contiene las consultas y operaciones de cuenta, `src/views` actualiza la interfaz y `src/controllers` coordina las acciones. En la base de datos, `lugares` tiene una relación de uno a muchos con `reportes`. Supabase Auth administra las cuentas y las políticas de acceso permiten leer los datos públicamente y limitan la escritura a los registros propios.
