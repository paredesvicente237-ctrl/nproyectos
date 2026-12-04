# Reporte privado de consultas web

Ruta `/mi-reporte`, enlazada como «Panel privado» en el pie de página y excluida del sitemap. La privacidad depende de la clave, no de ocultar la dirección. El endpoint de datos acepta solo peticiones del mismo origen y una clave aleatoria de al menos 32 caracteres en `Authorization: Bearer`, verificada contra SHA-256 mediante comparación constante. Sin cookies ni sesiones nuevas: no altera el Cotizador VA. La clave permanece en memoria del formulario, no se escribe en URL, cookies ni almacenamiento web; recargar/cerrar limpia el reporte. Solo servidor conoce el hash configurado. HTTPS obligatorio en despliegue.

## Configuración segura

- `COMMERCIAL_METRICS_ENABLED=1`, servidor. Apagado por defecto.
- `COMMERCIAL_REPORT_USER=vicente`, servidor. El reporte exige usuario y clave; no comparte usuarios con el Cotizador VA.
- `COMMERCIAL_REPORT_KEY_SHA256`: SHA-256 de una clave aleatoria de 32 bytes en base64url. Generarla y entregarla mediante almacenamiento privado aprobado, nunca Git ni chat. Renovar la clave cambiando el hash; ninguna contraseña del Cotizador debe tocarse.
- `COMMERCIAL_REPORT_USERS_JSON`: lista opcional de accesos adicionales, con objetos `{ "user": "nombre", "keySha256": "hash SHA-256" }`. Cada usuario utiliza una clave aleatoria propia de 32 bytes; nunca guardar contraseñas elegidas por personas usando SHA-256 simple. Solo servidor, variable secreta en Vercel y sin nombres/valores reales en Git. Los accesos tienen la misma lectura del panel, sin permisos sobre el Cotizador. Para revocar uno, quitar su entrada y redesplegar. Se rechaza toda la lista adicional si es inválida, tiene duplicados o intenta reemplazar al propietario; el acceso original se conserva. Entregar cada clave en un archivo privado individual para no divulgar las de los demás.
- `AI_ASSISTANT_DATABASE_URL`: usar exclusivamente Neon independiente del asesor. No existe fallback a `DATABASE_URL`.
- Validar persistencia, deduplicación y separación de ambientes con la base de Preview antes de producción. No se creó ni contrató ningún servicio.

## Definiciones

- `form_accepted`: Resend aceptó un formulario real. Se deduplica por el UUID de envío. No garantiza entrega en bandeja, lectura ni una persona diferente por formulario.
- `assistant_whatsapp`: el visitante completó/autorizó el resumen y pulsó continuar a WhatsApp; no confirma envío.
- `whatsapp_click`: clic en el enlace directo de WhatsApp.
- `email_click`: clic en `mailto:`; no confirma que redactó/envió correo.
- `quote_click`: intención al pulsar Cotizar; no es una solicitud.
- Sesiones: UUID aleatorio por pestaña, guardado solo con consentimiento y almacenado en servidor como hash; no corresponde a personas únicas. Los canales se superponen.

Los clics respetan la preferencia existente de medición. Solo se transmiten tipo de acción, UUIDs aleatorios y una ruta pública validada sin parámetros; nunca texto, nombres, RUT, teléfono, correo o IP en esta tabla. El servidor recibe IP para rate limiting y la guarda solo hasheada en su mecanismo existente. Retención máxima consultable: 90 días. La limpieza se ejecuta al escribir o consultar el reporte; si el sistema queda inactivo, los datos expirados pueden permanecer físicamente hasta reanudar su uso. Datos separados por `VERCEL_ENV`; desarrollo y Preview nunca se suman a producción. La política pública documenta este tratamiento; su revisión jurídica sigue pendiente por separado.

Medición de mejor esfuerzo: bloqueadores, falta de consentimiento y errores pueden causar subregistro. Si falla la base, el reporte da error en lugar de ceros. Si falla el registro después de enviar correo, el envío sigue siendo exitoso y se escribe solo un código de error sin datos en logs. No se reconstruyen estadísticas históricas.

## Visitas y presencia reciente

El panel incluye navegadores distintos del mes y por día, sesiones/pestañas, páginas vistas, visitantes del día actual de Chile y diez páginas más vistas. Usa un identificador aleatorio compartido entre pestañas en almacenamiento local con vencimiento fijo de 90 días; no lo crea antes del consentimiento. En la base se guarda solo su hash. Otro navegador/dispositivo o borrar el almacenamiento puede contarse como otro visitante; no representa personas únicas. Las cifras no son directamente comparables a Vercel porque usan otra metodología y solo cubren visitantes con consentimiento. No se importa histórico.

La tabla `public_commercial_visits` contiene una fila por navegación/vista, deduplicada mediante `view_hash`. Las señales de presencia no agregan páginas vistas. `public_commercial_presence` se actualiza como máximo una vez por minuto por pestaña si está visible y hubo actividad desde la última señal; tiene una fila por navegador y ambiente. “Online” cuenta registros vistos en los últimos cinco minutos, con precisión aproximada de un minuto, no conexiones abiertas ni personas mirando en este instante. Las filas vencidas se excluyen siempre de la consulta y se depuran al recibir tráfico o consultar el panel. Lectura estática sin interacción deja de enviar presencia; pestañas en segundo plano, panel, acceso y Cotizador no se miden. El número del panel se actualiza al pulsar Ver reporte, mostrando hora de consulta; no hay polling administrativo permanente.

## Pruebas de tráfico

`npm run test:commercial`: pruebas unitarias aisladas sin conexiones reales. `BASE_URL=http://localhost:3179 npm run test:commercial` añade la comprobación HTTP de noindex, ausencia en sitemap y bloqueo sin configuración/clave. No sustituye la validación de persistencia y deduplicación en Neon Preview. `npm run test:public` conserva el recorrido público con formularios simulados; solo se admite localhost.
