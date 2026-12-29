# Cadencia — Bot de Música para Discord (Lavalink v4.2 + Railway)

Bot de música completo en **Node.js 20 + discord.js v14 + lavalink-client v2.11** acompañado de un servidor **Lavalink v4.2** (soporte nativo para el protocolo de cifrado de voz **DAVE** de Discord y el plugin oficial `dev.lavalink.youtube:youtube-plugin:1.18.2`).

## Estructura del repositorio

```text
/bot        -> Código completo del bot de Discord (Docker + railway.toml)
/lavalink   -> Servidor Lavalink v4.2 anti-bloqueo YouTube (Docker + application.yml)
/src        -> Panel web interactivo para probar los botones, revisar archivos y descargar el ZIP
```

## Cómo desplegar en Railway sin errores (2 servicios)

### Paso 1: Crear el servicio **Lavalink**
1. En Railway, crea un nuevo proyecto y elige **Deploy from GitHub repo** (seleccionando este repositorio).
2. Ve a **Settings -> Root Directory** y escribe: `/lavalink`
3. Ve a **Variables** y agrega:
   - `PORT=2333`
   - `LAVALINK_PASSWORD=una_clave_larga_y_segura`
4. Espera a que aparezca `Lavalink is ready to accept connections.` en los logs.
5. Nota el nombre del host privado del servicio (normalmente `lavalink.railway.internal` o el nombre que le pongas al servicio + `.railway.internal`).

### Paso 2: Crear el servicio **Bot**
1. En el **mismo proyecto de Railway**, haz clic en **+ New -> GitHub Repo** y selecciona el mismo repositorio.
2. Ve a **Settings -> Root Directory** y escribe: `/bot`
3. Ve a **Variables** y agrega:
   - `DISCORD_TOKEN` (Token desde Discord Developer Portal -> Bot)
   - `CLIENT_ID` (Application ID desde General Information)
   - `GUILD_ID` *(opcional: ID de tu servidor para sincronizar comandos al instante)*
   - `LAVALINK_HOST=lavalink.railway.internal`
   - `LAVALINK_PORT=2333`
   - `LAVALINK_PASSWORD=la_misma_clave_del_servicio_lavalink`
   - `LAVALINK_SECURE=false`
   - `DEFAULT_SEARCH_PLATFORM=ytmsearch`
4. Railway detectará el `Dockerfile` y ejecutará el bot automáticamente con healthcheck en `/health`.

## Sobre bloqueos de YouTube en IPs compartidas
- El servidor Lavalink ya incluye `youtube-plugin:1.18.2` con rotación automática de clientes InnerTube (`ANDROID_VR`, `ANDROID_MUSIC`, `IOS`, `MWEB`, `TV`, `WEB`, `MUSIC`) y el bot hace fallback automático a **SoundCloud (`scsearch`)** si una búsqueda falla.
- Si YouTube bloquea la IP de Railway (casi ninguna canción carga), activa el inicio de sesión en el servicio **Lavalink** con una cuenta **secundaria** de Google (la cuenta puede ser sancionada):
  1. Añade `YOUTUBE_OAUTH_ENABLED=true` y despliega.
  2. En los logs aparece un código; introdúcelo en <https://www.google.com/device>.
  3. Copia el refresh token que imprimen los logs a la variable `YOUTUBE_REFRESH_TOKEN` y vuelve a desplegar.

## Controles interactivos incluidos
- **Botones fila 1:** Anterior, Pausar / Reanudar, Siguiente, Bucle (Desactivado / Canción / Cola), Stop.
- **Botones fila 2:** Vol -10%, Vol +10%, Mezclar cola, Ver cola paginada, Autoplay.
- **Menú fila 3:** Filtros de audio en vivo (Normal, Bassboost, Nightcore, Vaporwave, Karaoke, Audio 8D).
- **Comandos slash:** `/play`, `/pause`, `/resume`, `/skip`, `/previous`, `/stop`, `/loop`, `/volume`, `/shuffle`, `/queue`, `/nowplaying`, `/autoplay`, `/filter`, `/seek`, `/remove`, `/clear`.
