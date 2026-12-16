# Panel privado de Vercel Analytics

Ruta: `/mi-reporte`. Usa las cuentas ya configuradas con `COMMERCIAL_REPORT_USER` y `COMMERCIAL_REPORT_KEY_SHA256`, o `COMMERCIAL_REPORT_USERS_JSON`. No se debe compartir el hash ni la contraseña en el código.

## Conexión con Vercel

Configurar solo en el servidor, para producción:

- `VERCEL_ANALYTICS_TOKEN`: token personal de Vercel limitado al proyecto. Hereda los permisos de la cuenta dentro de ese alcance; debe mantenerse como secreto del servidor.
- `VERCEL_ANALYTICS_PROJECT_ID=prj_X7gXfIoTvgAHQdhQYWS3FPtm6eSn`
- `VERCEL_ANALYTICS_TEAM_ID=team_pW8cWqKacmJYmP8rRvUCcX7e`

El token nunca se envía al navegador. Tras agregar variables, se necesita una nueva implementación de producción para que Next.js las lea.

El panel consulta las métricas agregadas oficiales de Vercel para producción: total de visitantes y vistas del período seleccionado, evolución diaria, páginas, referencias, países, dispositivos, navegadores, sistemas operativos y eventos. Algunas dimensiones del panel original de Vercel, como tasa de rebote y hostnames, no están disponibles en los endpoints públicos consultados. UTM requiere Web Analytics Plus.

## Bloqueo comprobado el 16 de diciembre de 2026

El proyecto tiene Web Analytics habilitado y el dashboard muestra visitas reales. El token OAuth de la conexión ChatGPT puede listar el proyecto, pero al consultar Web Analytics devuelve `404 not_found: Web Analytics not found`. Un token personal de Vercel limitado al proyecto `nproyectos` quedó guardado exclusivamente como variable de entorno del servidor. El token anterior, cuyo valor no se alcanzó a copiar, fue eliminado. La consulta `visits/count` entrega un total sin filtro de fechas; los totales del panel se calculan desde `visits/aggregate?by=day` para corresponder al período seleccionado.

El token aprobado caduca el 16 de marzo de 2027. Habrá que rotarlo antes de esa fecha; el panel mostrará error si expira.
