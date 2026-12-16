# Panel privado de Vercel Analytics

Ruta: `/mi-reporte`. Usa las cuentas ya configuradas con `COMMERCIAL_REPORT_USER` y `COMMERCIAL_REPORT_KEY_SHA256`, o `COMMERCIAL_REPORT_USERS_JSON`. No se debe compartir el hash ni la contraseña en el código.

## Conexión con Vercel

Configurar solo en el servidor, para producción:

- `VERCEL_ANALYTICS_TOKEN`: token personal de Vercel con acceso de lectura al proyecto.
- `VERCEL_ANALYTICS_PROJECT_ID=prj_X7gXfIoTvgAHQdhQYWS3FPtm6eSn`
- `VERCEL_ANALYTICS_TEAM_ID=team_pW8cWqKacmJYmP8rRvUCcX7e`

El token nunca se envía al navegador. Tras agregar variables, se necesita una nueva implementación de producción para que Next.js las lea.

El panel consulta las métricas agregadas oficiales de Vercel para producción: total de visitantes y vistas, evolución diaria, páginas, referencias, países, dispositivos, navegadores, sistemas operativos y eventos. Algunas dimensiones del panel original de Vercel, como tasa de rebote y hostnames, no están disponibles en los endpoints públicos consultados. UTM requiere Web Analytics Plus.

## Bloqueo comprobado el 16 de diciembre de 2026

El proyecto tiene Web Analytics habilitado (`enabledAt` presente, `disabledAt` nulo), pero `GET /v1/query/web-analytics/visits/count` y `.../visits/aggregate` devuelven `404 not_found: Web Analytics not found` al consultarlos mediante la conexión Vercel autorizada, con el ID de proyecto y equipo correctos. No se inventan datos. Antes de publicar, probar el endpoint con un token de lectura del equipo; si persiste el 404, solicitar a Vercel que habilite o repare el acceso a la API para este proyecto.
