# Fulbo para Android

Es una **TWA** (Trusted Web Activity): la app abre https://fulbo.ezetarsi.com.ar a pantalla completa con Chrome por debajo,
así que todo cambio en la web aparece en la app sin publicar un APK nuevo.

- Paquete: `ar.com.ezetarsi.fulbo`
- Notificaciones: la web usa Web Push (`src/lib/push.ts`, `public/sw.js`). Dentro de la app Chrome se las delega a la app
  (`DelegationService`), así salen con el nombre e ícono de Fulbo. En Android 13+ el permiso lo pide la app.
- Pantalla completa: Android verifica `https://fulbo.ezetarsi.com.ar/.well-known/assetlinks.json`, que tiene que tener
  la huella SHA-256 del certificado de firma (`src/app/.well-known/assetlinks.json/route.ts`). Si no coincide, la app
  muestra una barra de dirección arriba.

## Compilar

GitHub Actions (`.github/workflows/android.yml`) compila y firma el APK en cada push a `main` que toque `android/`
(o a mano con "Run workflow"), y lo publica como release `android-N`. Necesita dos secrets del repo:

- `ANDROID_KEYSTORE_BASE64`: el keystore (`fulbo-release.jks`) en base64.
- `ANDROID_KEYSTORE_PASSWORD`: su clave (alias `fulbo`, misma clave para el store y la key).

**No perder el keystore**: sin él no se pueden publicar actualizaciones que se instalen encima de la app actual.

## Publicar el APK en la web

La página https://fulbo.ezetarsi.com.ar/descargar sirve el archivo `/mnt/datos/fulbo/apk/fulbo.apk` del server
(o el de la variable `APK_PATH`). Para publicar una versión nueva, bajar el APK del release y copiarlo ahí.

## Variables de entorno de la web para push

`VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` (generar con `npx web-push generate-vapid-keys`) y `VAPID_SUBJECT`
(por ejemplo `https://fulbo.ezetarsi.com.ar`). Sin ellas la web anda igual pero no manda notificaciones.
