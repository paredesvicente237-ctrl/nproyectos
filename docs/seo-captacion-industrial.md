# Captación industrial: medición y seguimiento

Este documento describe el método de seguimiento. Los informes de rendimiento, las consultas privadas de Search Console y los datos de Analytics se guardan localmente en `.seo-private/`, excluido de Git y de las rutas públicas del sitio.

## Rutina mensual

1. En Search Console, elegir la propiedad `https://www.nproyectos.cl/`, tipo Web y país Chile cuando corresponda. Comparar 28 días completos con los 28 días anteriores.
2. Revisar por separado consultas y páginas: clics, impresiones, CTR y posición media. Segmentar móvil/escritorio y marca/no marca; dar prioridad a páginas comerciales con impresiones y posiciones medias entre 4 y 20.
3. Registrar fecha, página y cambio en `.seo-private/seo-changes.csv`. Evitar conclusiones de un día o comparaciones con períodos de distinta duración.
4. En GA4, analizar visitas orgánicas y eventos solo cuando la configuración reciba datos y exista consentimiento. Un clic de WhatsApp no significa que el mensaje se haya enviado ni que ventas haya recibido una solicitud.
5. Contrastar las oportunidades con el registro comercial, con minimización de datos. Impresiones, clics, sesiones y conversaciones no son personas o ventas automáticamente.

## Estado técnico observado el 25 de noviembre de 2026

- Search Console muestra el sitemap `/sitemap.xml` como correcto; la última lectura visible fue el 20 de noviembre de 2026, con 16 URL descubiertas.
- No se recogieron suficientes datos de campo de Core Web Vitals para móvil o escritorio.
- PageSpeed Insights es una prueba de laboratorio y no sustituye datos de campo ni mediciones comerciales.
- No se enviaron mensajes, correos ni solicitudes comerciales para esta revisión.

No publicar informes privados en el sitio ni añadirlos al repositorio. La exclusión de Git protege nuevos cambios, pero no elimina información que pudiera estar ya en el historial del repositorio.
