# SEO industrial: auditoría y seguimiento

Fecha de revisión: 25 de noviembre de 2026.

## Hallazgos y prioridades

1. Search Console está accesible desde la cuenta autorizada. El sitemap figura como “Correcto”, leído el 20 de noviembre de 2026, con 16 páginas descubiertas. La propiedad muestra consultas y páginas; sus valores exactos se registran en el archivo local privado, no en este repositorio.
2. Existe oportunidad para “corte y plegado”: su página recibe impresiones y clics, pero la consulta genérica aparece con posición media baja. “Corte laser y plegado” tiene una muestra pequeña, que no debe extrapolarse.
3. “Fabricación metalmecánica” y “maestranza industrial Santiago” presentan impresiones sin clics en posiciones medias durante el período observado. Priorizar contenido útil, snippet claro y enlaces internos, sin crear páginas duplicadas.
4. El código ya define sitemap, robots, canonicals, metadatos sociales y datos estructurados. Debe volver a validarse el HTTP público desde una conexión externa antes de cualquier despliegue.
5. PageSpeed Insights/Lighthouse sobre la portada publicada: móvil 98 de rendimiento, 97 de accesibilidad, 100 de prácticas recomendadas y 100 de SEO; escritorio 100, 97, 100 y 100. Search Console no tiene datos de campo suficientes para Core Web Vitals por dispositivo.
6. Lighthouse midió aproximadamente 6,8 MB de carga de red y estimó ahorros modestos en imágenes y recursos. El video de corte (6,2 MB) se difirió para cargar y reproducirse solo cuando la galería entra en pantalla; el efecto solo podrá medirse tras publicar.
7. Falta confirmar con el taller materiales, espesores, límites por proceso, maquinaria y capacidades. También faltan casos con contexto verificable y permiso de uso de imágenes. No publicar datos técnicos o historias de clientes sin esa confirmación.

## Arquitectura existente

El proyecto define sitemap y robots, canonicals por servicio y producto, metadatos sociales y datos estructurados. Las rutas de servicio y producto contienen títulos, aplicaciones, preguntas frecuentes y acceso a cotización. La existencia de código no demuestra rastreo, validez de resultados enriquecidos ni despliegue.

La medición GA4 existente registra eventos de cotización, contacto, descargas, conversaciones y envío del formulario; requiere configuración válida y consentimiento. Confirmar su recepción sin datos personales y no contar un clic como una cotización recibida.

## Mapa de búsquedas: hipótesis a validar

Sin volúmenes ni dificultad cuantificada: la competencia indicada es una apreciación cualitativa de las páginas públicas, no una métrica de una herramienta.

| Intención y términos | Página existente | Prioridad / competencia estimada |
| --- | --- | --- |
| Cotizar maestranza industrial en Santiago, maestranza en La Granja | /maestranza-santiago | Alta / alta |
| Corte láser, servicio de corte y plegado de planchas, acero inoxidable según plano | /servicios/corte-plegado-planchas | Alta / alta |
| Fabricación metalmecánica, piezas y conjuntos según plano | /servicios/fabricacion-metalmecanica | Alta / alta |
| Soldadura MIG TIG, armado de piezas industriales | /servicios/soldadura-mig-tig | Alta / alta |
| Estructuras y soportes metálicos industriales | /servicios/estructuras-metalicas-industriales | Alta / alta |
| Control acústico industrial, salas de máquinas | /servicios/control-acustico-industrial | Alta / por validar |
| Panel acústico, splitter para ductos, silenciador de escape, celosía y espuma | Sus páginas individuales en /productos | Alta / por validar |
| Panel perforado y pantalla para soldadura | Sus páginas individuales en /productos | Media / por validar |

No crear páginas adicionales de corte láser o plegado hasta contar con información técnica diferenciada y evidencia de consultas en Search Console: hoy se solaparían con la página existente.

## Contenido y medición

Priorizar guías originales sobre cómo cotizar según plano, diferencias entre láser y guillotina, selección de paneles para salas de máquinas y antecedentes para un silenciador. Validar cada afirmación técnica con el equipo; enlazar la guía al servicio o producto correspondiente.

Usar `.seo-private/` para las consultas, métricas y fechas de cambios. En Search Console comparar 28 días completos con los 28 anteriores; separar consulta de página, móvil/escritorio y marca/no marca. En GA4 comprobar eventos aceptados por consentimiento; distinguir clics, formularios enviados y solicitudes recibidas. No atribuir ventas a SEO sin datos comerciales.
