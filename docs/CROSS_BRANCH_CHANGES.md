# Cambios transversales de la web comercial

## 2026-12-10 — Catálogo compartible en todos los planes, sólo staging

PlanCard y la comparación publicitan «Catálogo de productos para compartir» en
los seis planes. Sin cambios de precios, cupos, CTA, contratos o permisos.
Se conserva la versión a233b24 que sirve staging, incluida la ruta bio.
Astro check102 sin incidencias; build QA y1018 pruebas aprobadas.
Publicado en staging desde8ae4913. Codex confirmó las seis tarjetas y la comparación; detalles y vista393px conservados. No se modifica producción, POS ni Control desde este repositorio.

## 2026-12-02 — Enlace corto para perfiles de Cripton

- `/bio/` reúne los accesos a la web, los planes, el registro y las redes
  oficiales. `/enlaces/` conserva la compatibilidad mediante una redirección
  estática y un enlace manual al destino fijo `/bio/` del mismo dominio.
- Ambas páginas quedan fuera del sitemap y del índice. La prueba SEO verifica
  el destino exacto y la ausencia de formularios y scripts en esas páginas.
  No requiere cambios de API, POS ni base de datos.

## 2026-12-01 — Retirar el resumen de un checkout cancelado

- Hallazgo del navegador staging: la cancelación ya completada devuelve
  `currentOrder:null`, pero la suscripción en memoria todavía puede contener el
  pago vencido anterior. Mi cuenta ya no presenta esa referencia ni ofrece
  «Generar nuevo enlace»/continuar el pago retirado. También descarta metadatos
  no confirmados que correspondan a otra referencia que la orden actual.
- El render usa la vista vigente con las guardas existentes de sesión, tenant
  y generación; no modifica el DTO de suscripción ni calcula elegibilidad nueva.
  Muestra «Contratar» con el nombre elegido y conserva el flujo contractual y el
  POST autorizado por revisión. Consulta de pago durante cancelación pendiente,
  evidencia aprobada/cumplida y órdenes legadas vigentes permanecen disponibles.
- Consumidores: controlador trial-purchase y render de Mi cuenta. Sin cambios
  de API, permisos, SQL, configuración, POS, importes ni fechas de prueba.
  Conserva el marcador `data-trial-self-service="reference-api"` y las features
  ya requeridas; no introduce otra capacidad de runtime ni despliega el arreglo.
- Node24.22.3:436 pruebas focales aprobadas. Tres regresiones reproducían el fallo
  antes del cambio: cancelar pago vencido/rechazado/pendiente, elegir Profesional
  manteniendo Básico y sus fechas, refrescar sin resucitar el enlace y pasar al
  contrato/checkout nuevo sólo tras una acción explícita. Otros casos conservan
  pagos aprobados/cumplidos y evitan reanudar otra referencia. Evidencia simulada,
  sin navegador, aceptación contractual, cobro real ni cambios de servidor aquí.
  Suite staging completa1017/1017, Astro check100 archivos sin incidencias y
  build staging38 páginas aprobados con el perfil existente.
- Rama acotada desde9ace; fetch/revisión de ancestry y CROSS antes de editar.
  Paquetes anteriores y logs sin seguimiento se conservan fuera del commit.

## 2026-12-01 — Verificación explícita de cancelación por referencia

- Mi cuenta consume los campos opcionales `cancellation.verificationAvailable`
  (booleano) y `recheckAt` (fecha ISO con zona). Muestra la fecha recibida en hora
  Colombia y ofrece «Verificar y cancelar» sólo cuando el servidor lo permite.
  No calcula la ventana del proveedor ni deduce disponibilidad por el tiempo
  transcurrido. Las fechas y tipos inválidos bloquean la acción.
- El diálogo explica la consulta GET de Wompi realizada por el servidor dentro
  del POST explícito de cancelación. Conserva orden/revisión, clave idempotente,
  guards de sesión/tenant/generación e invalidación del contrato/checkout. No
  acepta términos, inicia cobros, genera enlaces ni promete cancelación inmediata.
  Actualizar sólo reconsulta; no hay worker, polling o replay automático en la web.
- El bloque de cancelación incluye el marcador HTML fijo
  `data-trial-self-service="reference-api"`. `contracts/api-features.json` añade
  `subscriptions.trial-payment-self-service.v1`, conservando todas las capacidades
  anteriores. Consumidores: API de trial-purchase/cancel-payment y empaquetador/
  publicador SaaS, que debe exigir esa capacidad al detectar el marcador. El padre
  integra el runtime y su gate por separado; este commit no publica la web.
- Compatibilidad: si la API omite ambos campos se conserva la cancelación legada,
  incluido `review_required.canRequest:true`. La cancelación pendiente mantiene
  checkout bloqueado y el mensaje API se presenta una vez. La lectura compatible
  no sustituye la exigencia de runtime al publicar esta nueva web. Sin cambios
  SQL, configuración, POS ni fechas de prueba.
- Validación Node24.22.3:430/430 pruebas focales de cuenta/contratos/soporte,
  incluidas parse/render/acción, campos inválidos, permisos, confirmaciones
  obsoletas, refresh sin replay e idempotencia. Astro check100 archivos sin
  incidencias, build local20 páginas y marcador comprobado en el HTML generado.
  Evidencia DOM/HTTP simulada; sin navegador, proveedor real, aceptación o deploy.
- Sync web: fetch de origin y revisión de ancestry/CROSS, sin commits entrantes
  desde `origin/develop`99d6643. Este repositorio no tiene `sync:check` ni checker
  común instalado. Los logs sin seguimiento de `artifacts/` quedan fuera del commit.

## 2026-12-01 — Cancelación publicada en producción

- Web productiva inmutable `2da2c5cbb991`, compatible con runtime SaaS
  `91eee0f46d2d` y Control045 (43/62). No se promovió el POS propio del otro
  chat; staging conserva su runtime `f6f4601c2e84` y configuración separada.
- Codex observó el diálogo y la solicitud de cancelación en Mi cuenta real,
  sin nuevo checkout, preservando plan y fechas de prueba. Control con propietario
  autenticado muestra la misma solicitud y selector bloqueado; el POS sigue
  accesible por SSO y su inventario termina de cargar. SQL acredita una solicitud,
  dos sesiones históricas sin extensión y cero pagos/eventos nuevos.
- La referencia original aún no está cerrada por Wompi. Vence el
  2026-12-02 18:21:28 Colombia y sigue necesitando conciliación o confirmación
  suficiente. No se ofrece generar otro cobro mientras permanezca ese riesgo.
- HTTPS, CORS y rutas exactas comprobados; Control mantiene restricción de IP
  y MFA. El árbol de `main` anterior era idéntico a `cfb20aa`; se reconciliaron
  ambos historiales conservando exactamente el árbol web validado, sin rehacer
  funcionalidad por los commits squash anteriores. Custodia externa manual y
  tarea del PC apagada se conservan. Evidencia detallada en el repositorio SaaS:
  `docs/QA_TRIAL_PAYMENT_CANCELLATION_2026-12-01.md`.

## 2026-12-01 — Resumen de pago coherente con la cancelación pendiente

- El resumen inferior de Mi cuenta consume el estado de cancelación de la vista
  trial-purchase vigente, con las mismas guardas de identidad/sesión/generación.
  waiting_expiry/review_required sustituyen la oferta de reintentar/continuar o
  generar otro enlace por una orientación neutral de cancelación pendiente.
  El botón de checkout se oculta y sigue deshabilitado; Consultar este pago
  conserva su enlace de sólo lectura y ambas acciones de actualizar se mantienen.
- El mensaje API permanece una sola vez en la selección de plan. No se promete
  cancelación inmediata, ausencia de pago o revisión automática. La ausencia del
  campo opcional conserva la presentación previa; sólo una vista nueva verificada
  retira la orientación de cancelación. No cambia fechas de prueba, POS, contexto,
  contratos HTTP, aceptación, idempotencia, permisos, precios ni llamadas de pago.
- Base280ea1a conservada; fetch y revisión de origin/develop trajeron únicamente
  su merge b4e0bcb sin diferencia de árbol, incorporado por fast-forward antes de
  editar. La web sigue sin sync:check/checker común; se aplica su revisión de
  remotos/ancestry/CROSS. Los logs previos sin seguimiento se conservan aparte.
- review_required no presupone soporte obligatorio: la API puede permitir
  canRequest:true tras verificar un fallo genuino. La web conserva ese botón
  y exige confirmación explícita para enviar otro POST; GET no cierra el intento.
  Sin evidencia suficiente sigue respetando canRequest:false y checkout bloqueado.
- Node24.22.3:547/547 pruebas enfocadas de cuenta/contrato/payment-source;
  las11 nuevas cubren2 estados de cancelación × pago vencido/rechazado/pendiente,
  legado sin campo opcional, reconsulta que lo retira y ausencia de metadatos de
  pago. Otras2 prueban revisión con canRequest:true/false y el resumen neutral,
  sin inferir permisos por fecha vencida. Los casos de cancelación reproducían
  el fallo antes del arreglo. Verifican
  consulta/refresh conservados, mensaje único, ausencia de POST/checkout y fechas
  intactas. Astro check100 archivos sin incidencias, build staging38 páginas y
  git diff --check aprobado. Logs ignorados
  `.logs/trial-cancellation-payment-presentation-{red,tests,check,build}.log`.
  Resumen neutral final: `.logs/trial-cancellation-neutral-presentation-{tests,check,build}.log`.
  DOM/HTTP simulados; sin navegador, pago, aceptación real o despliegue. El arreglo
  responde al hallazgo comunicado del navegador de staging; su aceptación
  desplegada posterior corresponde al integrador.

## 2026-12-01 — Solicitar cancelación del intento de pago durante la prueba (sólo UI)

- Contrato aditivo opcional de la vista GET/PUT trial-purchase y su nuevo POST:
  `cancellation?: {state:'available'|'waiting_expiry'|'review_required'|'cancelled',
  canRequest:boolean, requestedAt:string|null, safeAfter:string|null, message:string}`.
  La ausencia conserva el legado; un campo presente malformado bloquea la vista.
  Sólo `canRequest:true` muestra «Cancelar intento de pago» en la selección; se
  exige además orden actual, prueba sin convertir y el contexto comercial vigente.
- El diálogo nativo reutiliza el patrón y estilos de confirmación de Mi cuenta.
  Confirmar envía POST `/v1/me/subscription/trial-purchase/cancel-payment` con
  `{expectedOrderId:currentOrder.orderId, expectedRevision:choice.revision}`.
  Bearer y opciones privadas existentes; Idempotency-Key por payload en memoria,
  separado del PUT y conservado para reintentos explícitos del mismo contexto.
  Responde con la vista TrialPurchase normal; no se implementa API en este repo.
- Presenta los cuatro estados y message como texto, con requestedAt/safeAfter en
  America/Bogota (`YYYY-MM-DD HH:mm:ss (hora Colombia)`). La fecha no autoriza un
  pago. waiting_expiry/review_required fuerzan canCheckout=false aunque el flag
  recibido fuera true; el resto sigue bajo los permisos/capacidades del servidor.
  Solicitar no confirma revocación inmediata ni ausencia de pago. La UI indica
  que no se debe pagar un plan equivocado, tampoco presenta éxito al consultar
  o guardar una elección que el servidor mantiene con canSelect=false.
- canCheckout() exige explícitamente !pendingCancellation además del flag
  canCheckout del servidor y de la normalización defensiva del lector. Dos
  regresiones verifican waiting_expiry/review_required con canCheckout:true y
  que sólo una reconsulta explícita habilita la acción tras cambiar el estado.
- El mensaje autoritativo se muestra una sola vez en el párrafo de cancelación,
  con fecha de solicitud y fecha límite. Se omite blockingReason si repite ese
  mensaje o la cancelación pendiente ya explica el bloqueo. Se retira el aviso
  adicional largo; estado consultado y Actualizar bastan. No se promete revisión
  automática. Sin prueba verificable suficiente, la revisión requiere soporte y
  confirmación EXPRESA de Wompi de referencia cerrada sin pagos/transacciones en
  curso; una pantalla vacía no es esa evidencia. El servidor puede autorizar otro
  POST explícito tras un fallo certificado. La UI no deduce ni confirma esa prueba.
- Se invalida la continuación contractual y la clave/estado del checkout previo
  mediante onInvalidate; una respuesta válida vuelve a consultar el contrato con
  reloadContract, sin aceptar ni continuar checkout. Preserva sesión, empresa,
  suscripción y prueba. Mientras opera, excluye duplicados, selección, checkout,
  SSO y refresh. Un contrato abierto conserva su formulario y bloquea la acción.
  Generaciones/token/tenant/suscripción/objeto de sesión descartan HTTP, JSON y401
  tardíos. La confirmación también corresponde a su orden y revisión originales.
- Incertidumbre,409 o respuesta inválida requieren actualizar antes de reintentar;
  no se repite ni regenera automáticamente una solicitud o enlace. El botón de
  actualizar sólo relee la vista/catálogo/contrato. No hay temporizadores ni polling.
  No se aceptan términos, hacen pagos ni llaman proveedores en esta implementación.
- Consumidores: Mi cuenta y API SaaS/proxy compatibles, a cargo del padre. API y
  política de cancelación deben publicarse antes de usar la nueva capacidad. Sin
  SQL/migraciones, dependencias, cambios de permisos, POS o Cripton Control.
- Nuevo contracts/api-features.json, schema1/apiFeatures, declara las capacidades
  previas de trial/elección/contrato pagado y subscriptions.trial-payment-cancellation.v1.
  No existía un archivo equivalente en esta web. Se prueba el marcador exacto y
  la conservación de los requisitos previos. El empaquetador/publicador está en
  el padre y todavía declara una lista fija: debe trasladar estos apiFeatures al
  BUILD-MANIFEST del artefacto y exigirlos mediante su gate de publicación. Añadir
  el JSON a la fuente por sí solo no modifica ese empaquetador ni publica la web.
- Coordinación web: `sync:check` no existe y el common-dir web no tiene checker;
  la guía RELEASE_PUBLICATION_2026-11-29 exige revisar remotos/ancestry/CROSS y
  excluye aplicar el checker SaaS a esta historia independiente. Fetch completado;
  origin/develop sólo traía cfb20aa (merge sin cambio de árbol), incorporado por
  fast-forward desde975a74e. Los logs previos sin seguimiento en artifacts/ se
  conservaron. Tras la aclaración del usuario se creó
  `codex/trial-checkout-cancellation-web-20261201`, conservando los cambios. Fetch
  repetido: HEAD y origin/develop alineados en cfb20aa, sin entrantes. No se crea
  commit ni push propio.
- Evidencia local Windows, Node26.13.1 (cumple engines>=22.13):531/531 pruebas
  enfocadas de cuenta/contrato/payment-source y979/979 `npm run test:web` con perfil
  staging; `npm run check`:100 archivos,0 errores/advertencias/hints;
  `npm run build`:38 páginas staging; `git diff --check` aprobado. Logs ignorados
  `.logs/trial-cancellation-{focused-tests,full-tests,check,build}.log`.
  Los tests ejecutan controladores reales con DOM/HTTP sintéticos: payload/headers,
  idempotencia, espera/revisión/fechas, fallos,401, contrato real invalidado y
  reconsultado, bloqueo de formulario abierto, scopes con mismo token, carreras,
  legado y guardas de handlers. No se usó navegador, aceptación/pago real o deploy.
  Ajuste final con Node24.22.3:534/534 pruebas enfocadas de los mismos controladores;
  Astro check100 archivos sin errores/advertencias/hints y build staging38 páginas.
  Logs .logs/trial-cancellation-node24-{focused-tests,check,build}.log. No se repite
  la suite completa tras este ajuste UX/defensa/metadatos. El padre informa1091 pruebas
  API y cuatro flujos SQL nativos aislados, incluida confirmación sintética del
  proveedor; esto no acredita ausencia remota real de pagos. Quedan empaquetado,
  gate/publicación, proxy y recorrido integrado/confirmación real para el padre.

## 2026-11-30 — Recuperar el rechazo sin otro contrato inicial

- Cuando GET de suscripción y recuperación coinciden en una renovación
  rechazada con orden existente, Mi cuenta solicita su checkout al servidor
  sin reconstruir una oferta inicial. API compatible vuelve a validar contrato
  de destino, período, rechazo y cupos; un rechazo HTTP no habilita ningún pago.
  Se conservan las comprobaciones de referencia, período, importe, URL e
  idempotencia. Las compras/renovaciones ordinarias mantienen su formulario.
- Consumidores: Mi cuenta y el arreglo SaaS74a75656238f. Sin esquema nuevo,
  aceptación automática, migración, acceso o débito adicional. Regresiones del
  controlador real cubren éxito, denegación del servidor, referencias/períodos/
  importes ajenos y contratación ordinaria. Evidencia Codex se registra aparte.

## 2026-11-30 — Recuperación coherente al aceptar una bajada

- Aceptar el contrato programado invalida inmediatamente la cotización y los
  enlaces de recuperación del plan anterior. La oferta se vuelve a consultar
  automáticamente; nunca se presenta la tarifa anterior como pago del destino.
- Una lectura anterior al contrato, incluso tardía o401, no puede restaurar
  importes ni cerrar una sesión vigente. Se espera a que termine la operación
  propia y se consume una sola actualización pendiente, sin iniciar otro POST
  de checkout ni generar una segunda aceptación.
- Consumidores: Mi cuenta y el contrato existente GET de recuperación. No se
  añaden endpoints, permisos, datos almacenados, condiciones ni cobros. Las
  cuatro regresiones nuevas ejecutan el controlador real con oferta previa,
  respuesta tardía, fallo y401. La publicación y el recorrido Codex se acreditan
  después de validar API/worker y ambos perfiles de build.

## 2026-11-30 — Consentimiento de tarjeta según el contrato programado (staging)

- Nueva rama desde origin/develop56a0bdc, revisado y avanzado por fast-forward;
  este repositorio aún no ofrece sync:check ni comprobador común instalado.
- Con scheduled/wait_for_period_end se consulta GET del contrato del mismo
  changeId y se exige aceptación y oferta paid_plan_change coherente con la
  suscripción, origen, destino, período, ajuste y fechas. Se reutiliza
  readCustomerContract; nunca se llama a aceptación ni se toma el precio del
  catálogo o el importe proporcional0 como tarifa de renovación.
- La autorización de nueva tarjeta presenta offer.amountMinor/billingInterval
  y effectiveAt en Colombia. Un cambio de condiciones limpia las casillas y
  descarta tokenizaciones anteriores. GET fallido, no aceptado o ajeno impide
  un registro nuevo, sin modificar fuentes guardadas ni las puertas de POS,
  cancelación o recuperación. El callback también exige las condiciones vigentes.
- Consumidores: Mi cuenta y la API existente de contratos/fuentes. Sin cambio
  HTTP, permisos, datos, precios, esquema SQL o consentimiento del servidor:
  payment-sources conserva recurringConsent:true genérico. Se consulta el
  contrato aceptado aunque haya vencido su antigua ventana de cotización.
- Regresiones sin red: tarifas congeladas49900/59900, precio actual distinto,
  quote0, contrato ajeno/no aceptado, respuestas y JSON tardíos,401 de sesión
  previa, cambio de condiciones con widget abierto y liberación de busy tras
  invalidar scope con el mismo token. Comandos Node24: npm run check y
  npm run test:web. Esta fuente no acredita navegador, tarjeta real o despliegue.

## 2026-11-30 — Contrato del destino pagado y período futuro (sólo staging)

- Mi cuenta reutiliza el diálogo contractual para revisar y aceptar cambios de
  suscripciones pagadas. Consume `quoted/review_contract` y GET/POST
  `/v1/me/subscription/changes/:changeId/contract`. Comprueba empresa/suscripción,
  cambio, origen, destino, ajuste, fechas y hashes; no reutiliza el contrato
  inicial como aprobación de otro plan ni envía aceptación automáticamente.
- La aceptación habilita el checkout del mismo cambio o su programación al
  corte. La reanudación y la constancia conservan ese destino. Un período
  pagado que aún no empieza explica la fecha de disponibilidad y bloquea sólo
  el cambio de plan; el POS y la renovación mantienen sus controles.
- Depende del runtime SaaS con Control044/POS062 y
  `subscriptions.paid-plan-contracts.v1`. Publicar API/borde antes de la web;
  no promover esta web a producción con el runtime anterior. Ninguna
  aceptación histórica, política pública ni precio de catálogo se modifica.
- Validación local:908 pruebas, Astro sin incidencias y build staging38 páginas.
  La evidencia real de navegador, correos y Sandbox corresponde al integrador;
  no se equiparan estas pruebas a pagos externos ni se afirma despliegue aún.

## 2026-11-30 — Estado y vencimiento de la compra durante la prueba

- Sólo el panel de elección de compra presenta la orden con etiquetas españolas
  y su vencimiento en `YYYY-MM-DD HH:mm:ss (hora Colombia)`, zona America/Bogota,
  siguiendo el formato existente de facturación. Un estado nuevo se muestra como
  «Estado por confirmar», sin exponer el código ni inferir permisos de pago.
- El motivo informado por la API conserva su puntuación final al añadir la
  orientación para continuar el pago vigente; no se duplica el punto. Se mantienen
  referencia, datos originales y los flags autoritativos de la misma respuesta.
- Consumidor: panel de compra durante la prueba en Mi cuenta. No cambia el DTO,
  los endpoints, la autenticación, SSO, el checkout, los importes ni las fechas
  originales de prueba o sus otros formatos. Sin dependencias o migraciones nuevas.
- QA local Node24.22.1/pnpm11.25.0:322 pruebas enfocadas aprobadas; `qa:web` con
  perfil staging pasa Astro100 archivos sin errores, advertencias o hints,
  build38 páginas y853/853 pruebas. Cubre estados desconocidos, cambio de día en
  Colombia, offsets ISO y puntuación, preservando las autorizaciones del servidor.
  La revisión visual de este ajuste queda para el navegador del integrador;
  este bloque no usa VM/CUA ni despliega en staging o producción.

## 2026-11-29 — Elección de compra durante la prueba (preparación para staging)

- Mi cuenta conserva el plan y fechas de prueba y presenta por separado el plan
  que se va a contratar, con elección explícita entre los seis planes publicados,
  precio completo sin prorrateo, uso/capacidades y excepciones efectivas de Control.
- Consume GET/PUT `/v1/me/subscription/trial-purchase`. PUT envía únicamente
  `targetPlanCode` y `expectedRevision`, con autenticación e idempotencia. No cambia
  la suscripción, borra datos, cancela enlaces ni ordena un pago. Los flags
  `canSelect`/`canCheckout`, recursos y bloqueos proceden de la API compatible.
- Tras guardar se vuelve a consultar el contrato. La oferta debe coincidir con
  plan, priceId, importe, moneda y periodicidad elegidos; las constancias históricas
  y la aceptación operativa gratuita siguen independientes. Checkout conserva su
  endpoint y subscriptionId y añade `purchaseRevision` siempre desde la nueva UI.
  Su respuesta debe mantener el importe completo elegido antes de abrir Wompi.
- Consumidores: API SaaS, contratación, capacidades/overrides de Control y reserva
  de capacidad en POS durante un pago, que implementa el integrador por separado.
  Publicar primero la API/proxy compatibles; la web falla cerrada si la vista no
  puede verificarse. Sin migraciones, versiones legales, precios, claves ni cambios
  de producción desde este bloque web. No se comparte sesión con Control.
- Estado en memoria por sesión/tenant/suscripción; respuestas tardías se descartan,
  no hay replay automático y un PUT incierto exige consulta explícita. El refresh
  de elección permite volver a comprobar una excepción de Control. No reinicia un
  formulario contractual abierto ni reutiliza una oferta del destino anterior.
- Entrega limitada al commit y push propios de `codex/web-trial-plan-purchase-20261129`,
  sin integrar develop/main ni desplegar. Astro100 archivos sin incidencias,
  build staging38 páginas y850/850 pruebas locales (438 enfocadas) aprobados.
  Código/pruebas coincidentes por SHA256 con la evidencia validada; sólo se
  completa después la documentación de entrega. Comandos y límites en
  [compra durante la prueba](TRIAL_PLAN_PURCHASE_2026-11-29.md). No se usó navegador
  o VM: el build Ubuntu y la aceptación conectada permanecen pendientes del integrador.

## 2026-11-29 — PR4 integrado y continuidad de desarrollo

- PR4 integrado mediante squash estándar en main
  `95d04f36ea7478498fbc41a661c1d8684c9ed701`, con `verify-production` y
  `verify-staging` aprobados. Su árbol coincide exactamente con la candidata
  `250ced85f81059910487559cdadd12be4e94e608`: cinco usuarios en ambos Profesional.
- El merge de historia posterior conserva los commits originales de develop y
  de la candidata e incorpora main como ancestro. Develop y las ramas fuente
  reciben ese corte por fast-forward, sin force-push. Sólo avanza documentación
  de coordinación frente al main productivo; el código de aplicación es igual.
- Consumidores: integración web y próximo release. El build conserva el SHA de
  fuente250 y manifiesto `06724b36ad8d7393c4009b7d61c92318bc3f2c81b901aec76ced92cf4dbb4ed1`.
  Main identifica la promoción Git; el manifiesto identifica el artefacto real.
- La activación y comprobación pública pertenecen al integrador. Este cierre
  no usa VM/Caddy/navegador, no cambia perfiles, secretos, SQL ni contratos HTTP,
  y no declara por sí mismo el estado servido. Las notas siguientes conservan
  sus fases anteriores. [Cortes](RELEASE_PUBLICATION_2026-11-29.md).

## 2026-11-29 — Candidata productiva de planes, pendiente de activación

- Promueve las tarjetas Profesional/Profesional FE y la comparación a cinco
  usuarios desde develop `072b2da`. El único cambio de aplicación frente a main
  está en `src/pages/index.astro`; conserva precios, códigos y periodicidades.
- El build productivo se prepara desde su propio archivo Git, con instalación
  congelada, `build:public` (Astro check/build y auditorías) y `test:web` en Ubuntu.
  No se reutiliza dist ni configuración de staging.
- Conserva el perfil del manifiesto productivo `6be508efcf53c30fa81d15fd3d4a8a284f2f06f2`:
  teléfono `573124433217`, URLs públicas y versiones `2026-11-28-contacto-reg-prod`
  y `2026-11-28-contacto-prod`, con sus fuentes y huellas legales intactas.
- Consumidores: web comercial y promoción conjunta SaaS Control042. La API
  mantiene la autoridad sobre capacidades y cupos; el integrador debe verificar
  su compatibilidad antes de activar la web. Sin SQL ni cambios HTTP o de claves.
- La evidencia y los hashes definitivos proceden del BUILD-MANIFEST y los logs
  de la candidata, no de esta declaración de alcance. El PR y los checks no
  activan tráfico: merge de main, activación y aceptación pública siguen a cargo
  del integrador. [Preparación](WEB_PLANS_PRODUCTION_PREPARATION_2026-11-29.md).

## 2026-11-29 — Profesional con cinco usuarios (sólo pruebas)

- Las tarjetas Profesional y Profesional FE y la comparación ahora indican
  hasta cinco usuarios. Reutilizan el mismo catálogo de presentación; no cambia
  precio, plan code, periodicidad, prueba15 días ni aceptaciones anteriores.
- Coordinado con SaaS Control042 y su política de capacidades/cupos. Los límites
  efectivos y las ampliaciones comerciales se administran en Cripton Control.
- Rama `codex/plan-capacity-20261129`; validación y despliegue exclusivos de
  staging. Main y el sitio productivo conservan su publicación anterior.

## 2026-11-29 — Web productiva y reconciliación de ramas

- Main ya contiene el corte publicado con HTTPS en cripton.com.co; staging
  conserva su perfil y endpoints. PR1 se integró respetando checks e historia
  lineal. La candidata original y el árbol publicado se comprobaron idénticos.
- Integración y develop conservan los commits originales mediante un merge de
  historia sin cambios de archivos, con main como ancestro. Se verificó que el
  diff, índice y status del trabajo ajeno siguieran intactos.
- Consumidores: integración y preparación del próximo release conjunto SaaS/web.
  Sin cambios de UI, estilos, HTTP, paquetes legales, SQL, permisos o secretos.
  Un commit de documentación no cambia el build servido ni activa cobros.
- [Cortes y evidencia](RELEASE_PUBLICATION_2026-11-29.md). Los ensayos Sandbox
  anteriores no se presentan como cobros reales, ni el formulario de Control
  como una sesión MFA autenticada. Los pendientes interactivos siguen en el
  informe del integrador SaaS.

## 2026-11-28 — Contacto oficial y versiones legales nuevas

- Contacto oficial +573124433217, display +57 3124433217. Fallback, tel, WhatsApp,
  formulario, CI y entorno de ejemplo coinciden; override ajeno detiene el build.
- Cuatro paquetes exactos suministrados por Main desde SaaS, sin edición Web:
  contratos `2026-11-28-contacto-{qa,prod}` y registro
  `2026-11-28-contacto-reg-{qa,prod}`. Nuevas rutas y librería reutilizan render,
  validador y `signupLegalDigest`; conservan tres documentos, DPA, ANS y cinco
  declaraciones. Paquetes/librerías/rutas/exports anteriores siguen intactos.
- Selección activa coherente en registro, Mi cuenta, pie, centro legal, cookies
  y ConsentPanel; registro valida catálogo nuevo por perfil y Mi cuenta su hash.
  El build activo rechaza el selector productivo archivado. Las constancias
  previas se consultan con su evidencia original sin otra aceptación.
- Consumidores: API/catálogo legal/contrato por empresa y manifiesto/verificador
  conjunto. SaaS decide adopción, compatibilidad y acceso; Main mantiene los
  pins/operador y la publicación nativa. Mismos endpoints/payloads; sin SQL,
  migración, SaaS/POS/admin/worker ni política de cobro modificados desde Web.
- Borrador24 proyecta el nuevo contacto sin reescribir PDF/manifest anteriores;
  la prueba conserva el hash histórico revirtiendo sólo el cambio del teléfono.
  Evidencia histórica y paquetes anteriores inmutables. Las notas comerciales
  distinguen el contacto validado entonces del actual, sin falsear el recibo22.
- Node24.22.1/pnpm11.25.0: check98 sin incidencias, builds staging38/prod32 páginas,
  suites777/777 por perfil y navegador local staging/producción. No acredita publicación,
  aceptación API/SQL, proveedor, envío, pago o emisión fiscal. Detalles y huellas:
  [revisión de contacto](LEGAL_CONTACT_2026-11-28.md). Sin commit, push o VM.


## 2026-11-28 — Protección remota efectiva de main web

- GitHub aceptó y devolvió la política de `main`: checks staging/producción
  fijados a GitHub Actions, incluso administradores; historia lineal, sin
  force-push ni borrado. No agrega revisores ni cambia ramas o default branch.
- Código ece1bc5 y documentación07df80c pasan los dos perfiles en integración
  y develop. La configuración no despliega y la base main sigue histórica.
- Registro: WEB_MAIN_PROTECTION_2026-11-28.json. Evidencia de settings releídos;
  sin push negativo. El límite del plan privado SaaS sigue separado.

## 2026-11-28 — Corte público autorizado y ramas separadas

- Autorización expresa del propietario para publicar en Git los datos del
  proveedor de los documentos. `ece1bc5` ya está publicado; dejó de estar
  bloqueado por la autorización de NIT/dirección.
- Integración web y `develop` parten de ese corte; `main` se inicializa en la
  raíz histórica de Astro y no se declara un release productivo desplegado.
  El trabajo local ajeno se conservó byte a byte al hacer fast-forward.
- CI separa ambos perfiles, sin despliegue. La candidata conjunta y los gates
  operativos siguen pendientes. No cambios de UI, contratos, esquema, política
  adoptada, POS/admin, infraestructura o sitio staging servido.
- Detalles: RELEASE_BRANCHES_2026-11-28.md. Publicar estos metadatos no significa
  haber probado registro/pagos productivos ni habilitado producción fiscal.

## 2026-11-28 — Revisión final y CI de perfiles separados

- Registro: el aviso de estado usa su identificador propio; antes seleccionaba
  la primera clase `.status`, sobrescribía la ayuda del teléfono y dejaba
  «Consultando condiciones» al pie incluso tras un error. Se conserva la ayuda
  y se informa el resultado en el estado accesible correcto, sin habilitar un
  registro si falta el catálogo legal. Regresión de éxito y fallo incorporada.
- Perfil productivo: check/build y754/754 pruebas; navegador Codex confirma
  términos/huellas, enlace desde centro legal y error de API cerrada correctamente
  presentado. No es una prueba de registro productivo, pago o envío de correo.
- CI nueva con Node24/pnpm11.25.0 y lock congelado: valida staging y producción
  por separado, sin secretos, indexación ni despliegue automático. Los gates de
  proveedor y promoción coordinada SaaS/web siguen siendo independientes.

## 2026-11-28 — Selección legal productiva aislada

- Copias exactas desde SaaS `5bd50d0`, `production-minimum-2026-11-28.json` y
  `signup-production-minimum-2026-11-28.json`, con scopes `production` y
  `production_signup`. No se renombran paquetes QA ni se sustituyen fuentes,
  huellas o aceptaciones anteriores; `.gitattributes -text` conserva sus bytes.
- Selector explícito `2026-11-28-registro-prod` limitado a los orígenes HTTPS
  `cripton.com.co` y `www.cripton.com.co`, sin credenciales, rutas, puertos ajenos,
  query o fragmento. Registro exige API/POS productivos explícitos y concordantes.
  Sin selector sigue09-01; QA sólo se genera en staging y producción sólo en
  sus dos hosts. No se cambia el sitio de staging publicado.
- Cinco documentos íntegros y ANS derivado de las siete secciones originales
  de términos. Reutiliza layouts/estilos/render/digests, sin rediseño, otro
  calendario ni cuarta aceptación. Enlaces de centro legal, pie, registro,
  cookies, consentimiento y documentos relacionados coherentes por ambiente.
- Registro comprueba versión y destinos del catálogo antes de habilitar su
  casilla; Mi cuenta comprueba versión/huella del paquete productivo recibido
  y versión operativa. Rechazo conserva campos y no registra ni paga. La API
  sigue gobernando adopción, evidencia, acceso y elegibilidad de pago.
- Consumidores: catálogo legal y contrato por empresa de la API SaaS productiva.
  Mismos endpoints y payloads; sin migración, POS/admin, correo ni recursos nuevos.
  No se habilita admisión, producción fiscal o Wompi por compilar estos textos.
- Evidencia, comandos, fuentes y límites: [QA productiva](LEGAL_PRODUCTION_2026-11-28.md).
  Producción y staging:753/753 cada uno, Astro check de90 archivos sin incidencias,
  builds separados de26/32 páginas y matriz legal25/25. Navegador local confirma
  centro legal, ANS, hashes/cookies y enlaces productivos; sin callback API real.
  Sin VM, aceptación, proveedor, commit o push. El CI nuevo corresponde a main.

## 2026-11-28 — Recuperación de intento Nequi al contratar la prueba

- Mi cuenta consume opcionalmente `trial.payment` del servidor:checkoutSessionId,
  referencia,estado público y vencimiento. Ausencia/null conserva APIs anteriores;
  contenido inválido falla cerrado. Esta vista no autoriza un nuevo pago.
- El representante ve Consultar este pago,Actualizar estado del pago y Reintentar
  pago en Wompi según el resultado. Reutiliza el POSTtrial-checkout,contrato,
  sesión y suscripción activos; jamás envía importe/tenant arbitrario ni cobra
  desde el retorno. Confirmado bloquea otro checkout también en el controlador.
- Volver de Wompi mediante Atrás/BFCache actualiza la cuenta y desbloquea el botón
  que permanecía ocupado tras navegar. Una respuesta perdida conserva la clave;
  volver de la navegación o actualizar un enlace vencido permite nueva clave,
  con las guardas de historial/idempotencia de la API aún obligatorias.
- Resultado de contratación fallida/vencida ofrece Volver a intentar desde Mi
  cuenta; no manda al usuario a repetir registro,verificación o contraseña.
- Sin estilos,SQL,documentos legales o cambios de otros módulos. API debe publicar
  la recuperación certificada de ERROR antes de activar este corte coordinado.
- Check limpio,buildstaging32 páginas,web737/737 (ocho casos nuevos). Navegador y
  proveedor se registran después de publicar; esta prueba local no los acredita.

### Publicación y aceptación externa del mismo corte

Web `1f61a5505e85` y runtime SaaS `aac06653f57f` publicados en staging. Check y
build Linux correctos; manifiesto de 89 archivos verificado. Codex reprodujo y
cerró la orden Nequi original, de $79.900 COP: ERROR → reabrir después de más de
45 minutos → DECLINED → volver a Mi cuenta → reabrir → APPROVED → Plan contratado.
Se conservaron referencia, checkout vigente, contraseña, empresa y aceptación
contractual anterior. Mi cuenta mostró un soporte, el período pagado y el botón
de reintento oculto; SSO abrió Facturar. No se activó renovación automática.

Contraste de sólo lectura: tres pagos históricos intactos, uno aprobado, un
checkout, un período y una conversión. La prueba original termina el 13 de
diciembre de 2026 y el período pagado el 13 de enero de 2027; no se perdieron los
días gratis. Los tres webhooks test tienen firma válida y están procesados.
Correo de confirmación published en outbox; no nueva inspección de bandeja.

Hubo DNS intermitente del navegador hacia Wompi; una pestaña nueva con el mismo
checkout permitió continuar sin modificar red ni protecciones. Atrás/BFCache
queda respaldado por la regresión automatizada, no por ese cambio de pestaña.
La aprobación se confirmó al actualizar después del webhook, no desde el retorno.
Sólo contratación de prueba y Sandbox: no certifica producción ni otros flujos.
Evidencia completa en SaaS: `docs/QA_NEQUI_RECOVERY_2026-11-28.md`.


### Corte publicado28/nov01:44:05 Colombia

Weba226399/runtime9b719ab,89 archivos de manifiesto,check/buildLinux aprobados.
Catálogo28 adoptado por operador privado con ensayo y replay;históricos intactos.
Codex comprobó teléfono obligatorio,enlaces/ANS/textos y Mi cuenta existente sin
reaceptar. No nueva cuenta,pago o correo. SQL13/36,soporte39,release94,web729.
[Alcance y límites](LEGAL_SLA_2026-11-28.md#publicación-y-navegador--corte-posterior-de-integración).


## 2026-11-28 — SLA/ANS público derivado del contrato canónico

- Copias exactas de `staging-minimum-2026-11-28.json` y
  `signup-minimum-qa-2026-11-28.json`, protegidas por `.gitattributes -text`.
  Digests canónicos fijados y visibles: contrato
  `9190257110fcc6112dbf9d7cec992ec1faf815dfd4733b0040824d71f0e4abfb`;
  registro `69364980e64abaa00d281f7f4ce9d04828ea5b433c037620c5981201a5627467`.
- Selector `2026-11-28-prueba-minima-qa` exclusivo del origen HTTPS staging.
  Términos/privacidad de registro nuevos y tres documentos contractuales completos
  en sus rutas versionadas. SLA independiente en
  `/legal/versiones/2026-11-28-minimo-qa/sla/`, derivado sólo de las siete
  secciones canónicas de soporte/ANS de términos, sin reescribirlas ni duplicar
  un calendario. Primera respuesta humana: un día hábil de diez horas,
  lunes a viernes08–18 Colombia, excluidos festivos nacionales. Mantiene
  ejemplos, separación de resolución/urgencias legales y ausencia de soporte24/7.
- Centro legal, pie, sección de soporte de términos del registro28 y documentos
  afines enlazan el SLA. Éste enlaza términos íntegros, privacidad y anexo.
  Mismo EditorialLayout/marca/estilos, noindex y huellas de documento/paquete;
  la vista SLA identifica el hash de términos completos, sin crear otro documento.
- Consumidores: registro y lectura previa del contrato por empresa de API SaaS.
  Sin cambios HTTP, permisos, SQL, aceptación, UI de teléfono o calendario.
  Tres documentos/cinco casillas; paquetes/rutas anteriores preservados. Las
  fuentes28 definitivas corrigen las menciones opcionales del teléfono en ambas
  políticas de privacidad y el título de elecciones del registro. El teléfono
  obligatorio no implica publicidad ni mensajes automáticos por WhatsApp.
- QA final Node24.22.3: check87 sin errores/advertencias/hints, build32 páginas,
  729/729 pruebas aprobadas, incluidas las regresiones legales de las fuentes
  definitivas. Fetch web previo al commit: base8b94839 sin entrantes; gate SaaS
  remoto alineado sobre df3fa8d. Evidencia: [informe](LEGAL_SLA_2026-11-28.md).
  Build Linux, navegador,
  publicación y adopción a cargo del integrador. Esta preparación no registra
  aceptaciones28 ni adopta condiciones productivas.

## 2026-11-27 — Revisión de dirección sin reemplazar documentos adoptados

- Copias exactas de `signup-minimum-qa-2026-11-27.json` y
  `staging-minimum-2026-11-27.json` entregadas desde SaaS. Sólo dirección
  `Cl 78 C 130 55` y referencias internas de fecha/versión del27 respecto al25.
  Paquetes, rutas y fuentes anteriores intactos; no se escriben aceptaciones.
- Nuevo selector explícito `PUBLIC_REGISTRATION_LEGAL_VERSION=2026-11-27-prueba-minima-qa`
  exclusivo del origen HTTPS de staging. Publica términos/privacidad nuevos en
  `/legal/versiones/2026-11-27-prueba-minima-qa/` y reutiliza los enlaces centrales
  de pie, centro legal, cookies y ConsentPanel. Sin selector permanece09-01;
  las rutas QA viejas y nuevas siguen generándose en staging.
- Consumidores: catálogo de registro API y contrato por empresa/SSO/primer pago.
  API debe preservar la compatibilidad exacta por digest del paquete mínimo25;
  el operador de adopción SaaS controla los cortes y la nueva política. Esta web
  no aplica SQL, publica catálogos ni cambia el control de acceso.
- El borrador24 sigue `review-only`: se corrige la misma dirección en su fuente
  y se regeneran sus tres PDF y manifiesto, sin modificar `docs/legal/history`.
- QA local con Node24.22.3/pnpm11.25.0: Astro check81 sin incidencias, build26
  páginas y724/724 pruebas aprobadas, incluidas18 legales. JSON exactos/digest27
  comprobados;22 páginas PDF renderizadas y revisadas. Gate remoto previo al
  commit correcto sobre SaaS981649d, sin entrantes. Pruebas y límites en
  [informe de la revisión](LEGAL_ADDRESS_REVISION_2026-11-27.md).
  El integrador publicó runtime2f1604259946 y webbd6ac161b6e8 en staging;
  Linux check/build26 correctos. Catálogo y contrato adoptados el28/nov00:08:29
  Colombia con huellas y cohortes anteriores intactas. Codex confirmó dirección
  corta en ambos textos, catálogo/API27 en registro y enlaces de cookies/pie.
  Sin nuevas aceptaciones, registros, pagos o correos; producción intacta.

## 2026-11-27 — Acuerdo antes de preparar renovación o recuperación

- La prueba real encontró que preparar una renovación sin contrato sólo mostraba
  el rechazo correcto de la API. Mi cuenta abre ahora el mismo diálogo contractual
  antes del POST y, después de aceptar, continúa exclusivamente la acción elegida:
  conversión de prueba o renovación/recuperación del período revisado.
- Conserva token, sesión, empresa, suscripción, generación de oferta, referencia
  rechazada, validación de importe/fechas e idempotencia. Cancelar el diálogo,
  actualizar la oferta, salir o cambiar de sesión no ejecuta una acción anterior.
  Aceptar no paga ni registra tarjeta; sólo prepara el checkout para su revisión.
- Contrato HTTP, versiones legales, aceptaciones, SQL, POS y Control no cambian.
  Compatible con la API staging publicada. Regresiones con el diálogo y controlador
  reales; despliegue y aceptación del resultado se registran en el informe SaaS.

## 2026-11-27 — Alta secuencial y comunicaciones de cobro

- Registro exige teléfono E.164 válido para altas nuevas, sin consentimiento
  WhatsApp implícito. API conserva replay histórico. Después de verificar, la
  pantalla sigue la preparación real del POS y distingue clave inicial y acceso
  ya existente; no dispara restablecimientos por crear otra empresa.
- Reenvío de clave inicial por `/v1/owner-onboarding/resend-password-setup`,
  prueba opaca e idempotencia, con cooldown60s del servidor. Sin token en logs ni
  datos de otras empresas. Mensajes y botones reflejan el paso vigente.
- Mi cuenta muestra pagos aprobados, soporte PDF autenticado e imprimible y
  limitación de históricos sin evidencia. Paginación privada y detalle desde
  enlace de correo. El tenant de URL es sólo pista, validada por membresía en
  API. Bearer sólo en cabecera; nunca en enlace o almacenamiento persistente.
- Preferencias versionadas de recordatorios de pago y autorización WhatsApp
  separada. No afectan correo de seguridad ni soporte aprobado. Respuestas
  tardías no alteran otra sesión. Controles reutilizan estilos de FlowLayout.
- Renovación manual anticipada consulta la oferta de API y conserva los
  bloqueos de pago pendiente/ambiguo y las fechas ya cubiertas. Abrir un enlace
  no cobra. Requiere publicación coordinada de API/worker/Control041/edge.
- Validación de código: web714/714, helper de billing y Astro sin incidencias;
  build correcto. SQL/proveedores/Gmail/Codex y despliegue se documentan después
  del recorrido en staging; esta entrada no los acredita todavía.

## 2026-11-26 — Oferta contractual clara antes de aceptar

- CUA del cliente nuevo mostró un permiso de reporte como «Facturacion
  electronica: Incluido» junto a la emisión no incluida, y una cuota electrónica
  cero como incluida. La proyección identifica `reports.*.read` como reportes y
  muestra las cuotas habilitadas de cero como «Sin capacidad incluida».
- El importe se identifica como total del plan. Para `taxBehavior=unspecified`
  se explica que no hay desglose ni recargo tributario en este checkout. Código
  canónico confirma amountMinor=total, tax_minor=0 y rechazo de exclusive o
  implementación distinta de cero. No se afirma IVA incluido, tarifa cero o
  exención del proveedor. Inclusive/exclusive históricos conservan su descripción.
- Sólo presentación y pruebas: no se modifica JSON, huella, aceptación, catálogo,
  precio, permiso ni documento público. Se conserva el mismo render para la
  constancia histórica y sus datos íntegros. Consumidores: acuerdo y recibo de
  Mi cuenta; sin contrato HTTP ni SQL nuevos. QA web668, Astro check y build24
  correctos; validación del resultado publicado en CUA pendiente de despliegue.

## 2026-11-26 — Abrir solicitudes y constancias desde su correo

- CUA confirmó que el enlace recibido conservaba `case`, pero Mi cuenta sólo
  mostraba la lista. Ahora un único UUID `case` o `contract` solicita su detalle
  después de autenticarse y seleccionar la empresa. Un caso fuera de la primera
  página se consulta por su ruta privada, sin búsqueda global de empresas.
- No acepta parámetros duplicados, ambiguos o rutas. Conserva comprobaciones
  de caso/constancia, tenant, principal, rol y generación de sesión; una respuesta
  tardía no cambia de propietario. No acepta contratos ni genera pagos, SSO,
  solicitudes o datos persistentes por abrir un enlace. Los errores se reintentan
  sólo por acción explícita y un enlace usado no reabre el diálogo al actualizar.
- Sin contrato HTTP, SQL, permiso o documento público nuevo. Compatible con
  las rutas privadas existentes de API/Control.664 pruebas web completas,
  185 enfocadas sobre el diff final, Astro check limpio y build24 páginas.
  Despliegue y nueva validación CUA se acreditan por separado.

## 2026-11-25 — Mensajes públicos de red y eventos de soporte040

- Login, contrato/constancia, checkout de prueba y soporte muestran mensajes
  españoles ante fallos de red/JSON, conservando errores API conocidos y
  validaciones propias, sin exponer mensajes arbitrarios de transporte.
- Resultados inciertos conservan texto y claves para reintento manual;
  no confirman recepción/aceptación ni provocan reenvíos o pagos automáticos.
- El cliente acepta transferred y claim_annotated como «Declaración de traslado
  registrada» y «Declaración de anotación registrada». Omite procedureProof
  no expuesto; mantiene validación y aislamiento por caso, empresa y principal.
- Sin cambios HTTP, SQL, permisos ni paquetes adoptados. Validación local con
  instalación frozen aislada:275 pruebas específicas,618 completas, Astro
  check73 sin errores/advertencias/hints y build24 páginas. CUA posterior
  sobre el dominio queda a cargo de Main; no se presume por estos tests.

## 2026-11-25 — Encargo previo al POS y documentos mínimos de staging

- Consumidor de API/Control039: GET existente `customer-contract` incorpora
  `operationalAccess` y `canAccept`. «Abrir POS» consulta sin caché; representante
  acepta por POST existente, relee el estado y sólo entonces solicita SSO. No
  inicia checkout en esa intención. Miembros consultan estado y reciben guía;
  datos operativos ausentes/inválidos o errores bloquean SSO sin cerrar Mi cuenta.
  Publicar coordinadamente la API compatible y la web; la API/POS aplican el gate.
- El contrato comercial conserva su intención separada y `trial.canConvert`;
  compra habilitada desde el primer minuto y días2/4, conservando el saldo gratis.
  Se muestran las subsecciones completas del paquete, incluidas las de proveedores.
  Tokens/datos declarados en memoria; cambio de sesión/empresa invalida respuestas.
- Dos packets copiados exactamente desde SaaS en `contracts/legal`: acuerdo
  2026-11-25-minimo-qa y registro2026-11-25-prueba-minima-qa. Nuevo selector/rutas
  de registro sólo en HTTPS staging. Pie, centro, cookies y ConsentPanel comparten
  privacidad seleccionada; aviso de cookies2026-11-23 conserva su decisión propia.
  Documentos/rutas anteriores intactos. Sin modificar esquema ni adoptar políticas
  desde web; main coordina migración/publicación/adopción y CROSS SaaS.
- Plazos30/90 desde terminación registrada;90 días habilita revisión y depuración
  manual controlada. Objetivo SQL de siete días condicional a custodia/restauración,
  sin prometer un máximo universal ni ejecución por pulsar un botón.
- Validación final Windows/Node24.22.3: instalación frozen aislada pnpm11.25.0,
  check73 archivos con0 errores/advertencias/hints, build24 páginas y588/588 pruebas.
  Evidencia/copia exacta en README. Sin commit de Brand/demo, CUA, SQL, proveedores,
  deploy ni nuevas aceptaciones legales; main acredita publicación y recorrido real.

## 2026-11-25 — Publicación coordinada y páginas contrastadas en Codex Browser

- Main activó web7663c68/SaaS6f004c4;77 archivos web verificados y fuente
  registrada en la recuperación existente. Catálogo2026-11-25-prueba-qa adoptado
 22:48:09.636Z. Política035 y aceptaciones históricas conservan huella agregada.
- Ubuntu limpio:37 específicos, Astro check0 y build22p. CUA real abrió registro,
  términos/privacidad con versión y hashes concordantes. No nueva cuenta, correo,
  contrato o pago aún: falta la aceptación puntual requerida por el navegador.
- Diferencia EOL en fuente SaaS/web reconciliada por igualdad completa del JSON y
  huella canónica, conservando los hashes de ambos artefactos. Sin editar09-01,
  producción, POS, Control, DNS o recursos nuevos. Ver SIGNUP_TRIAL_QA_2026-11-25.md
  y el informe/evidencia homónimos en pos_saas. Versiones documentales posteriores
  no cambian el commit del estático servido ni requieren otro despliegue.

## 2026-11-25 — Tipos Node declarados y recuperación de aceptación vencida

- Sobre135c594: `@types/node` pasa a devDependency explícita `^22.15.30`;
  pnpm11.25.0 actualiza el lock a22.20.5 y sus peers. Corrige el TS2591 de
  `node:crypto` detectado por main en Ubuntu limpio, sin ambient any ni ignores.
- Registro consume exclusivamente HTTP409 `signup_legal_acceptance_stale`
  de la API6f004c4 para invalidar intento/clave/acceptedAt, desmarcar aceptación
  y recargar el catálogo con `cache: no-store`. Conserva campos, presenta el
  mensaje del servidor (incluida fecha/hora) como texto y exige aceptación manual.
  Sin submit automático. Fallo de catálogo bloquea continuar; red, respuesta
  ambigua,5xx y conflictos ajenos conservan la clave/cuerpo originales.
- Portabilidad de pruebas: LF explícito sólo para el packet QA, cuyo SHA256 no
  cambia; archivos históricos mantienen hashes de bytes. La comparación de las
  fuentes09-01 admite exclusivamente la conversión EOL del checkout, siguiendo
  `legal-review.test.mjs`. No se editan fuentes legales ni archivos históricos.
- Validación local Windows/Node24.22.3: instalación aislada sin junction con
  pnpm11.25.0 `--frozen-lockfile`,37/37 pruebas específicas (31 cliente y6 rutas),
  Astro check71 archivos con0 errores/advertencias/hints. No se repite la suite
  completa. Main debe acreditar el nuevo build Ubuntu; sin commit/deploy propios.
- Sin migraciones ni cambio de catálogo, versiones, pagos o verificación de
  correo. Detalles/comandos y límites: `SIGNUP_TRIAL_QA_2026-11-25.md`.

## 2026-11-25 — Documentos inmutables para registro de prueba QA en staging

- Copia exacta de `pos_saas/contracts/legal/signup-trial-qa-2026-11-25.json`,
  versión2026-11-25-prueba-qa y scope staging_trial_qa; dos rutas estáticas bajo
  `/legal/versiones/2026-11-25-prueba-qa/` con términos/privacidad del packet,
  secciones completas y SHA256 de documento canónico compatible con contractDigest.
- Opt-in PUBLIC_REGISTRATION_LEGAL_VERSION sólo para el host HTTPS staging exacto.
  Pie y centro legal seleccionan esa versión; ausencia conserva09-01. Las rutas
  versionadas se mantienen en staging al retirar el selector; producción no las
  genera y rechaza el opt-in QA. Noindex/canonical/sitemap conservan su política.
- Consumidores: enlaces informativos y URLs del catálogo de signup SaaS. Sin nuevo
  HTTP ni cambio de registro, pagos, demo, planes, POS o admin. Main coordina
  publicación/adopción SQL y deploy. No se adoptan los borradores de39 apartados.
- Validación local:542/542 pruebas, Astro check0 errores/advertencias/hints y
  builds de defaults/QA correctos, con rechazo de QA sobre origen productivo.
- Términos/privacidad y archivo09-01 preservados byte por byte. Brand.astro y
  pago/demo.astro ajenos no se incorporan. Pruebas del bloque cubren snapshots,
  builds reales de variantes, huellas,15d, consultas y rechazo fuera de staging;
  alcance/operación: `SIGNUP_TRIAL_QA_2026-11-25.md`. Navegador/adopción/deploy
  corresponden al integrador; este bloque no los ejecuta.

## 2026-11-25 — Subsanación de reclamos propios

- Consumidor de pos_saas@17b2dee y Control038. Usa únicamente POST autenticado
  `/v1/me/legal-support/cases/:caseId/completion`, versión e Idempotency-Key;
  conserva borrador ante fallo/conflicto y obliga revisar el estado más reciente.
- Requerimiento, subsanación y cierre conservan recibo original. El plazo es de
  dos meses desde la notificación; la fecha mínima interna no aparece como un
  vencimiento definitivo. El navegador no calcula ni reinicia plazos legales.
- notificationProof opcional se presenta como declaración del operador, con
  fecha/referencia en texto seguro; no acredita entrega independiente ni abre
  enlaces aportados. Cierre no borra datos ni impide presentar otro reclamo.
- Compatibilidad con casos anteriores sin claimCompletion. Se preservan sesión,
  empresa activa, permisos, contratación, pagos y POS. Sin adjuntos de identidad.
- 536 pruebas web aprobadas, incluyendo73 de soporte, Astro check/build correctos.
  DOM y HTTP sintéticos; CUA, recepción real y dominio aún pendientes del bloqueo
  Windows1920. No despliegue ni adopción de condiciones productivas.


## 2026-11-25 — Contratación por empresa y seguimiento de solicitudes

- Consumidor de `pos_saas@bec4838`: GET/POST customer-contract, recibo privado y
  casos propios legal-support. API aplica la autoridad; la web no confirma pagos,
  habilitación DIAN o identidad oficial. No cambia registro, marketing o cookies.
- Reutiliza sesión de Mi cuenta, SSO, Wompi y prueba15d. Carga sólo datos declarados
  sin adjuntar identificación. Cinco consentimientos sin preselección; renovación
  recurrente permanece en su flujo independiente. JSON/constancia imprimible.
- Requiere publicación coordinada y Control035/037; no activa una versión por sí
  sola. Política inactiva/package null conserva compatibilidad; un fallo del paso
  no se convierte en aceptación ni deshabilita el acceso permitido al POS.
- Soporte/consultas/reclamos con constancia/plazos del servidor. Principal y
  tenant comprobados al leer respuestas; no comparte permisos de Control.
- No se modifican Brand.astro ni pago/demo.astro que estaban pendientes en el
  checkout principal. Nueva evidencia, límites y operación en
  `CUSTOMER_CONTRACTS_2026-11-25.md`.
- test:web438 aprobadas. Astro check/build por CLI instalado; navegador real y
  bandeja aún pendientes de reparación Windows1920. Sin despliegue ni aceptación
  productiva, con versiones/aceptaciones anteriores conservadas.

## 2026-11-24 — Tres documentos jurídicos y coherencia fiscal

- Revisión preparada de términos, privacidad y anexo de transmisión, a partir
  de 2026-10-26. Identidad de proveedor natural comprobada y condiciones de soporte,
  cancelación y salida aprobadas por el titular; no se activan sin verificar
  mecanismos. JSON único compartido por preview y tres PDF versionados.
- Historial inmutable con SHA256 de fuentes antiguas y baseline activo intacto;
  no modifica el catálogo API, consentimientos, migraciones o registro. El preview
  conserva noindex y protección frente a un release indexable. Sin vigencia.
- Consumidores: web/editorial FE y revisión coordinada en POS Ayuda, Control y
  correos de pago/renovación. Cliente cumple deber fiscal; Cripton su integración
  y controles. Interno/Sandbox no equivalen a emisión productiva.
- Compatibilidad: no cambia HTTP, precios, plan, pagos, consentimiento recurrente
  ni autenticación. No se toca Brand ni el checkout demo modificados por el usuario.
- Validación: 276 pruebas web, Astro check/build aprobados; tres PDF/22 páginas
  revisados y 152 párrafos/elementos cotejados. Preview HTTP local200/noindex.
  El navegador Codex falla antes de conectar (CreateProcessWithLogonW1920);
  revisión interactiva pendiente. No se despliega al dominio en este bloque.
- Pendientes reales y fuentes: `LEGAL_REVIEW_2026-11-24.md`. No se ofrece
  inmunidad frente a errores propios ni certificación jurídica/productiva.

## 2026-11-23 — Transparencia de cookies y preferencias por finalidad

- El aviso informativo y el acceso «Cookies y privacidad» se presentan en las
  rutas editoriales también sin GA4, en local y staging. Sin proveedor solo
  permiten confirmar almacenamiento necesario; no simulan aceptar seguimiento.
- Se conserva el bloqueo de GA4 fuera del origen canónico, con query, en rutas
  privadas y sin revisión/ID/flag público. Analítica requiere aceptación expresa;
  GPC/DNT prevalecen. No se configura un proveedor ni se habilita medición real.
- Preferencia local v2: decisión, fecha, vencimiento de 180 días, versión del
  aviso y alcance del proveedor. No reutiliza autorizaciones anteriores ni las
  de un proveedor distinto. Retirada y borrado entre pestañas detienen medición;
  el rechazo no borra datos de registro/pago y funciona con storage bloqueado.
- Consumidores: componentes compartidos de la web y página informativa de cookies.
  Se conserva el contrato HTTP, catálogo, 15 días gratis, autenticación, POS y
  Control; sin SQL ni migraciones. Los textos y hashes legales aceptados de
  términos/privacidad permanecen vigentes e intactos. No es una nueva aceptación
  contractual. El panel guarda un recibo local, no un registro central firmado.
- Validación y límites: `QA_COOKIES_2026-11-23.md`. Antes de habilitar GA4 real
  sigue siendo necesaria la revisión del proveedor, propiedad, retención y
  tratamientos/transferencias correspondientes. Los flags continúan apagados.
- Cierre: 272 pruebas y check/build aprobados; publicación estática final
  `dda2d55d639f` en staging, 75 archivos verificados, sin reiniciar POS/Control.
  Navegador en escritorio/móvil: persistencia, reapertura, scroll/guardado y
  política correctos; selector de títulos aislado tras revisar el build real.

## 2026-11-17 — Índice informativo legal sin oferta de demostración

- Resuelve el pendiente comercial del bloque anterior con autorización expresa:
  sólo la frase orientativa de /legal/ cambia a prueba gratis de 15 días sin
  tarjeta y planes de pago. No modifica documentos, versiones legales, textos
  vinculantes ni enlaces de aceptación/privacidad. No requiere versionar legales.
- Consumidores: personas que consultan los canales de ayuda y ventas. Sin cambios
  HTTP/tipos, API, worker, SQL, permisos, runtime o checkout; sin migración ni
  orden adicional de publicación. Brand.astro y pago/demo.astro ajenos intactos.
- La auditoría semántica de HTML/SEO/JSON-LD sin demo cubre ahora todas las rutas
  públicas, incluido el centro legal. Nueva regresión verifica su frase, canales,
  enlaces documentales y versiones. Continúan los hashes de documentos aceptados.
  Check/build y 265/265 pruebas locales en exportación limpia con Node24/pnpm11,
  env staging noindex; bundle Linux final preparado, sin SSH/UI ni despliegue.

## 2026-11-17 — Oferta pública única: 15 días gratis, sin tarjeta

- Sustituye ofertas comerciales de demo por prueba gratis de 15 días: portada,
  soluciones, guía, confianza, navegación/pie, metadatos, JSON-LD y mensaje
  preparado de WhatsApp/correo. Continuar después requiere un plan de pago;
  expresa el límite como una prueba por cuenta elegible, sin afirmar detección
  de una persona entre alias. No promete gratuidad permanente ni repetición
  ilimitada de pruebas.
- Consumidores: API de registro/verificación y worker de correo, cuya política
  de signup y protección contra abuso pertenecen al integrador. Sin cambios
  HTTP/tipos, SQL, permisos, catálogo/precios, sesión, checkout legacy o flags
  internos. Sin migración. El integrador habilita el modo público con
  CUSTOMER_SIGNUP_PUBLIC_SINCE una sola vez en backend; no cambia rutas API.
  Coordinar la publicación con esa política.
- CTA de alta conservan /registro y los seis códigos de plan; sin nuevas rutas
  públicas/canónicas. La página de pago local se conserva en astro dev; el hook
  de producción publica en /pago/demo sólo una redirección fija al registro,
  sin parámetros ni controlador local, también en staging noindex. Mantiene
  pagos Sandbox/pruebas y local_demo; no son una oferta comercial.
- Excluye trabajo ajeno en Brand.astro y pago/demo.astro, activos, diseño y legales.
  Pendiente explícito fuera de alcance: frase comercial «planes y demostraciones»
  en src/pages/legal/index.astro:15; el integrador debe autorizar su corrección.
- Validación: suite Astro existente más regresiones sobre HTML real del build
  (copy, SEO/JSON-LD, enlaces de alta y privacidad de la ruta local) y controlador
  de contacto real en VM (WhatsApp/mailto sin envío automático, validación, foco,
  invalidación de mensaje anterior). Exportación limpia: check sin diagnósticos,
  build y 264/264 pruebas con Node24.22.1/pnpm11.25.0 y env staging noindex. Linux
  se entrega como comandos reproducibles, sin SSH, UI ni despliegue en este bloque.

## 2026-11-17 — PNG positivo para correo sobre fondo blanco

- Añade sólo /brand/v1.0/cripton_horizontal_color_v1.0.png, exportación738×199
  del SVG oficial del mismo nombre. Fuente SHA256:
  dd240d31abb5c92d304904e94c305fe79cac0e8bcc55faef3121e68d0d9eec22.
  PNG SHA256:90eaef34445c2344be5ae8900146c9b95d0b4f88d61c49049179ce1bfb154529.
- Manual oficial: Cripton_Kit_Marca_v1_0/00_manual/Cripton_Manual_Texto_v1_0.md,
  revisión1.1.0, apartados Correcciones, Fondos claros y Tabla de tamaños mínimos.
  Conserva paths, proporción, espacios negativos, marino#051828 y cian#31CCD4.
  PNG RGBA transparente: el fondo blanco uniforme corresponde al marco HTML
  del correo, como exige el manual; no se integra un rectángulo al imagotipo.
- Exportación reproducible: Sharp0.35.4/libvips8.18.6, density144, resize738×199
  fit=contain/alpha0, sRGB con withIccProfile('srgb'), PNG compressionLevel9,
  adaptiveFiltering=false,
  palette=false/progressive=false. Redondeo de proporción inferior a un píxel.
- Consumidor: plantilla común del worker SaaS. Publicar este recurso antes del
  worker que lo referencia. URL y bytes del PNG reverso anterior se preservan.
  Sin cambios de login, páginas, CSS, dependencias, API, SQL ni pagos.
- Pruebas Sharp verifican formato, hashes, colores, transparencia, geometría
  contra el vector y copia exacta en dist. La evidencia Linux del commit se
  conserva en artifacts del integrador; esto no acredita visualización en Gmail.


## 2026-11-16 — Logo raster para correo transaccional de Cripton

- Añade únicamente public/brand/v1.0/cripton_horizontal_reverso_v1.0.png,
  exportación PNG transparente 738×199 del SVG oficial del mismo nombre.
  Source SHA256:1083a405fbe7f3755b4e8c3b4027821413733f60d86a1335293b25d6d9baa2ac.
- Consumidor: marco HTML del worker SaaS. Usa el origen web ya configurado;
  imagen pública sin cookies, token, destinatario o seguimiento. PNG conserva
  proporción y marca; permite clientes de correo que no muestran SVG.
- Publicar este recurso antes del worker que lo referencia. No cambia páginas,
  formularios, precio, SEO, componentes de marca, SQL ni contratos HTTP.
- Reenvío anterior aceptado en Codex: correo inicial y segundo mensaje reales
  en la bandeja principal de santy.2992.2@gmail.com, desde notificaciones;
  contador60s, recarga sin reiniciar espera, mismo enlace y acceso recibidos.
  La recepción en santy.slike.2992@gmail.com fue confirmada por el propietario.
  Evidencia de branding posterior se registra en pos_saas/docs/.

## 2026-11-16 — Reenvío de verificación después de un minuto

- Registro muestra recibo, contador60s y botón Reenviar correo. Usa POST
  signup-intents/:id/resend-verification con email original e Idempotency-Key;
  acepta202 genérico, respeta429 y preserva clave ante pérdida de respuesta.
- Alta admite verificationEmail opcional (resendAvailableAt/retryAfterSeconds).
  API antigua usa espera local conservadora; publicar API/borde de pos_saas
  3f52263 antes de esta web.503 email_delivery_unavailable conserva formulario.
- Recarga recupera sólo id/email/expiry/resendAt sin enviar automáticamente.
  Migra recibos locales anteriores sin conservar su formulario completo. La
  creación conserva su idempotencia previa ante recarga/fallo de red. Verificar
  limpia sólo el recibo propio, después de validar el resultado de la API.
- Enlace vencido permite volver al registro; corregir correo es explícito, sin
  borrar la solicitud del servidor ni modificar pruebas, pagos o permisos.
- Sin cambios de dependencias, marca, estilos globales, precios o páginas de pago.
  Pruebas del controlador/timer, red, doble clic, recarga,503 y storage bloqueado;
  aceptación del proveedor/bandeja y despliegue se registran en pos_saas/docs/
  QA_SIGNUP_EMAIL_RESEND_2026-11-16.md.


## 2026-11-15 — Texto de la prueba ya contratada

- Mi cuenta usa el estado canónico `trial.status=converted` para sustituir la
  invitación a contratar por orientación al período pagado de la suscripción,
  conservando que contratar no activa la renovación automática. Las pruebas
  abiertas mantienen su texto y los clientes sin trial no muestran ese bloque.
- Corrección sólo de presentación: sin cambios de contrato HTTP, permisos, SQL,
  API ni worker. No requiere migración ni orden de publicación adicional.
- La aceptación real de conversión fue informada por el integrador (Activo,
  vencimiento 15 de diciembre y confirmación de contratación). Esta corrección
  se verifica con el controlador real en VM; navegador desplegado queda al
  integrador. No se ejecutan CUA, pagos, proveedores ni despliegues en este bloque.
- Node 24: 157/157 pruebas de cuenta (incluye conversión y actualización),
  Astro check sobre 51 archivos sin errores, advertencias ni hints.

## 2026-11-14 — Prueba gratuita canónica de 15 días

- Registro/verificación consumen trial_setup sin checkout automático; legacy pagado conserva checkout. Mi cuenta valida trial nullable, fechas UTC/canConvert del servidor y no infiere un período pagado.
- Contratación explícita con POST trial-checkout e idempotencia; retorno trial_conversion separado de signup. Prueba activa/expirada no habilita recuperación de deuda, cambio de plan o cobro recurrente. Member no recibe acciones de pago.
- Landing/planes anuncian 15 días sin tarjeta/cobro automático, con precio posterior. JSON-LD mantiene precios pagados; sin afirmación de gratuidad permanente. Conservados Brand/demo ajenos.
- API/worker/SQL029 y contratos deben publicarse primero desde pos_saas, incluida la ruta trial-checkout en el acceso HTTP del entorno. La web no crea ni extiende pruebas, modifica SSO o decide elegibilidad. Sin SQL, commit/deploy por este agente.
- Validación Node 24: test:web 231/231, build:public y sus auditorías aprobados; Astro cero errores/advertencias/hints. Codex IAB local verificó trial_setup, cuenta activa/expirada y retorno trial_conversion con respuestas sintéticas. Viewport medido 393×852 en cuenta expirada; tarjeta, recuperación y cambio de plan ocultos. Sin DB/proveedor/correo; no equivale a aceptación de staging ni pago real. Pendiente recorrido integrado después del despliegue compatible.


## 2026-11-10 — Publicación y aceptación externa de recuperación

- Web c90569e publicada en codex/staging-signup-recovery e integrada mediante
  fast-forward en codex/pagina-pos-landing, preservando trabajo local de marca.
  Activa en staging después del runtime compatible SaaS 53a51fc4fb0d.
- Build aislado Ubuntu: Node 24.22.2, lockfile congelado, 164/164 pruebas,
  Astro check/build y HTML/SEO aprobados. El fallo Windows de parseCookie
  anterior es del entorno de build; no se cambiaron dependencias para ocultarlo.
- En navegador: período fallido/importe/referencia visibles; rechazo oficial
  Sandbox y correo desde pagos; reintento aprobado con misma orden/checkout.
  Actualizar retiró aviso/enlaces y mostró Activo. Retorno antiguo reconoció
  la recuperación; login nuevo y SSO al mismo tenant abrieron Inicio del POS.
- SQL confirma una adopción, una aprobación y un período paid. Fuente local
  revoked/auto_renew=false, sin nuevos cargos recurrentes. Sin cambios de
  migraciones, dependencias, CSS, marca, legales o indexación de staging.
- Evidencia detallada: pos_saas/docs/QA_RENEWAL_CYCLE_2026-11-09.md. No acredita
  producción, QR Bre-B, fallo ambiguo externo ni todos los módulos del POS.
  Los apartados siguientes conservan la evidencia previa al despliegue.

## 2026-11-10 — Aviso y recuperación del próximo período rechazado

- Mi cuenta consume `renewalIssue?: {subscriptionPeriodId, status:'failed',
  paymentStatus:'declined', periodStart, periodEnd, amountMinor, currency:'COP',
  reference, recordedAt} | null` de GET `/v1/me/subscription`. Ausente/null
  conserva compatibilidad; UUID, tipos, estados, fechas UTC reales/intervalo,
  entero seguro positivo, moneda y referencia se validan antes de aplicar la
  respuesta. Un detalle malformado no se convierte en estado confirmado.
- El aviso separa el próximo período rechazado de la cobertura actual; muestra
  importe con centavos, fechas UTC y referencia, y guía a recuperación/soporte.
  Recuperación se consulta también en active con issue, con los roles existentes.
  `blocked/not_due` indica no habilitado por servidor; ningún bloqueo se elude.
- Oferta y checkout se contrastan con el rechazo revisado (importe, período,
  referencia e ID de período). Conserva GET/POST e idempotencia existentes, sin
  importe calculado ni endpoints nuevos. La API coordinada debe reutilizar la
  misma orden tras rechazo definitivo incluso antes del corte y bloquear
  pendientes/ambiguos/aprobados. No se decide ni confirma un pago en JavaScript.
- Actualizar con `renewalIssue: null` retira aviso/datos y enlaces anteriores;
  logout/401 actual también los limpian. Login, refresh y respuestas JSON/HTTP
  tardías conservan aislamiento mediante generaciones y guardas de sesión.
- Consumidores: portal web y API SaaS. Publicar primero API y su recuperación;
  el contrato compartido/root lo documenta el integrador. Sin migraciones,
  dependencias, CSS adicional, cambios de retorno de pago, términos o marca.
- Validación Node24.22.1: 104/104 pruebas de cuenta (13 nuevas), 129/129 junto
  al retorno y 157/157 de las cinco suites de lógica sin auditoría SEO. Astro
  check: 46 archivos, cero errores/advertencias/hints. Build detenido en
  prerender por `Named export 'parseCookie' not found` del módulo `cookie`,
  incidencia Windows ya documentada; HTML/SEO final sin validar. No se alteran
  dependencias para ocultarla. `git diff --check` aprobado.
- Pruebas con DOM/HTTP/SDK simulados; ver [contrato y recorrido](SUBSCRIPTION_RECOVERY.md).
  Aceptación con sesión en navegador, backend/proveedor y publicación quedan
  para el padre. Checkout aislado `artifacts/web-qa-recovery`, sin commit ni push.
  Coordinación root: control remoto intentado sin acceso; diagnóstico offline
  alineado y referencias web locales sin entrantes, sin certificar fetch nuevo.

## 2026-11-10 — Recuperación de checkout tras rechazo definitivo

- El retorno distingue «Consultar de nuevo» (sólo lectura) de intentar otro
  pago: indica abrir el enlace original de verificación del correo. No guarda
  tokens ni checkout con datos personales en el almacenamiento de retorno,
  ni crea una orden desde esa pantalla.
- Requiere la corrección coordinada de resume-checkout en pos_saas: permitir
  abandono sin pagos o sólo rechazos definitivos, conservar el mismo checkout
  vigente y bloquear pendientes/ambiguos y cualquier aprobación histórica.
  El endpoint, posesión del enlace y vencimientos se mantienen. Publicar y
  validar API antes de este estático; no se acredita aún el ensayo externo.
- Sin estilos, dependencias ni migraciones nuevas. Ubuntu: Astro check/build
  y 151/151 pruebas aprobados. Web bcdb16b publicada y activada después del
  runtime compatible ed0e7d1fb96a. El registro QA aún espera aceptación puntual
  de términos: no se acredita rechazo Wompi ni reintento externo por estos tests.

## 2026-11-10 — Actualización manual también para cuentas vigentes

- Mi cuenta mueve el botón nativo «Actualizar suscripción» a sus acciones
  generales, fuera de recovery. Reutiliza estilos, lectura autenticada de
  suscripción y `/v1/me/tenants`, validación de la empresa activa y guardas
  de token/generación. Fecha, estado y acciones se actualizan juntos después
  de ambas lecturas; un fallo previo conserva la vista confirmada.
- Progreso, resultado y error usan el status accesible visible de la cuenta.
  El botón deshabilitado y `aria-busy` acompañan la guarda de duplicados.
  Un 401 actual ejecuta el reset existente; respuestas/JSON/401 tardíos no
  cambian un login posterior ni restauran controles de otra sesión. Permite
  reintentar fallos GET sin recargar autenticación ni la página.
- Exclusión con operaciones en curso: renovar/cancelar, SSO, preparación de
  metadatos/SDK/POST de tarjeta y cotización/checkout de plan bloquean el
  refresco. Mientras éste lee, sus botones/confirmaciones y consentimientos
  quedan deshabilitados con guardas en handlers; no se ocultan por busy ni se
  añaden estilos. `finally` restaura controles sólo en la sesión vigente,
  conservando bloqueos previos de tarjeta ante resultados ambiguos.
- Un widget reabrible sin callback de cierre queda superado por el refresco:
  sus tokens tardíos no envían un POST y se puede abrir un intento nuevo.
  Las respuestas antiguas de cambio de plan tampoco continúan checkout ni
  liberan el bloqueo de un refresco posterior. Cancelar en vuelo conserva la
  identidad de cuenta hasta aplicar su respuesta y cerrar el modal.
- Consumidores: portal Mi cuenta y estático web. Compatible con las API
  actuales; sin rutas nuevas, polling, cambios de permisos, migraciones,
  llamadas al proveedor ni cobros. Recovery conserva su oferta e idempotencia.
- Validación Node24: 116/116 pruebas de cuenta y retorno de pago; Astro check
  sobre 46 archivos sin errores, advertencias ni hints. Los casos nuevos
  cubren ubicación/nombre accesible, cuenta vigente con nuevo fin/acciones,
  busy/duplicados, reset401, respuestas tardías y GET recuperable con reintento.
  Ocho casos adicionales con HTTP/SDK diferidos prueban exclusión en ambos
  sentidos, confirmación del modal, controles restaurados, reintentos y que
  una operación vieja no desbloquee la sesión nueva. No llaman al proveedor.
- Navegador local con Astro y HTTP sintético: cuenta activa actualiza el fin
  de enero a febrero2030, muestra éxito, conserva el resumen ante503, permite
  reintentar y vuelve al login/foco Correo ante401. SDK/proveedor deshabilitados;
  no acredita aceptación backend ni cargo real. Sin commit ni deploy. El ciclo
  UI de cancelar/reactivar y la evidencia backend continúan con el operador.
  Revisión de exclusión en navegador: GET retrasado mantiene visibles y
  deshabilitados plan, tarjeta, renovación y POS; al completarse recuperan su
  disponibilidad anterior. No se ejecuta el ciclo real de cancelación/cobro.

Cierre posterior de este bloque: commit 221c59b publicado y build aislado
Ubuntu con Node 24.22.2/pnpm 11.25.0, Astro check/build sin incidencias y suite
completa 151/151. Activado sólo dist en staging por enlace atómico, sin reiniciar
API, POS o worker. Navegador real con QA Recurrencia: progreso y bloqueo temporal,
«Suscripción actualizada», fin 10 de diciembre y cancelación preservados;
controles restaurados. SQL conserva un pago y una orden REN. Runtime 8ae78d53ca20,
cuatro servicios activos y edge HTTPS aprobado (21 variantes/26 preflights).
La evidencia local sintética anterior se distingue de esta aceptación real.
Informe compartido en pos_saas: docs/QA_RENEWAL_CYCLE_2026-11-09.md.
## 2026-11-10 — Recuperación con sesión vencida

- Seguimiento: una renovación anticipada ya pagada puede adelantar el inicio
  del período. Cancelar/reactivar exige intervalo válido y fin vigente, sin
  bloquear por inicio futuro: coincide con subscriptions.ts y conserva roles,
  estados y guardas del servidor. Caso nuevo cubre +2h, fin +mes y expiración.

- Un 401 de la sesión actual al releer suscripción, tenant, oferta o preparar
  checkout utiliza el mismo reset de Cerrar sesión. Limpia resumen, acciones,
  enlaces de pago y consentimientos, y presenta el login con un mensaje claro.
- Una respuesta tardía de una sesión anterior no cierra el acceso posterior.
  Errores 403 o temporales conservan la sesión y muestran el error existente.
- Sólo cambia Mi cuenta y sus pruebas; no altera rutas, tokens, almacenamiento,
  términos, precios, migraciones ni permisos. Casos nuevos verifican cada etapa,
  cadenas detenidas, ausencia de acciones con contexto vencido y login posterior.
  La construcción y aceptación desplegada se documentan en el repositorio SaaS.

## 2026-11-09 — Acciones de cuenta coherentes con estado y período

- Mi cuenta deshabilita «Abrir POS» para tenants fuera de active/restricted y
  roles fuera del contrato de membresía. Retira href, marca aria-disabled y
  conserva la guarda del handler contra eventos programáticos/duplicados.
  No deniega por fecha vencida los estados grace/restricted que el servidor
  permite; SSO y sus limitaciones siguen bajo autoridad del backend.
- Cancelar/reactivar conserva roles y estado de cancelación; sólo ofrece las
  acciones con período válido inicio <= ahora < fin. El handler vuelve a
  comprobarlo al confirmar. Se explica el atraso junto al estado de la cuenta.
- Actualizar recovery relee suscripción y la empresa activa mediante el GET
  existente /v1/me/tenants. No reutiliza estado/rol antiguo ni acepta otro tenant.
  SSO y cambios de renovación ignoran respuestas de otra sesión/vista.
- Consumidores: web Mi cuenta y despliegue estático. Sin contratos nuevos,
  migraciones, cambios de permisos, SDK, proveedor ni checkout. Pruebas VM de
  estados, roles, fechas límite, ARIA y respuestas obsoletas; aceptación Linux
  y navegador a cargo del operador. Ver [detalle](SUBSCRIPTION_RECOVERY.md).

## 2026-11-09 — Recuperación manual desde el vencimiento anterior

- Mi cuenta consume GET autenticado `/v1/me/subscription/recovery` y la variante
  `{type:'recovery',subscriptionId,expectedPeriodStart}` del POST existente de
  billing/checkout-sessions. Importes y períodos proceden del servidor. Reutiliza
  un pendiente y conserva idempotencia ante respuesta incierta; otro período
  requiere actualizar la oferta. No calcula fechas de cobro desde el nuevo pago.
- Retorno: GET público de checkout incorpora `recovery` y cobertura actual.
  Conserva polling acotado y espera `fulfilled`; un período aplicado que todavía
  acaba en pasado muestra deuda pendiente y Mi cuenta, sin empresa lista,
  contraseña inicial o SSO automático. Storage es opcional y no acredita pago.
- Tarjeta: muestra gestión en estados vencidos ya admitidos por API. Conserva
  helper Wompi, carga lazy, retry y los tres consentimientos del prerequisito.
- Consumidores: publicar API y GET/HEAD/OPTIONS exactos del proxy antes de web;
  los POST existentes y el payload de upgrade se conservan. Sin migraciones,
  reglas de proveedor, precios ni cambios de SDK en este bloque frontend.
- Pruebas de UI/contrato con DOM/HTTP/reloj simulados y Astro check. No equivalen
  a aceptación de navegador, DB, cobro ni despliegue. Ver [detalle](SUBSCRIPTION_RECOVERY.md).

## 2026-10-26 — Calidad de frontend y formularios

- Consumidores: web/registro y despliegue comercial. Se conservan contratos HTTP,
  payload, códigos de planes, aceptación jurídica e idempotencia de API. Sin SQL.
- Validador accesible compartido; errores españoles y bloqueo del registro hasta
  cargar catálogo legal. No envía datos por sí mismo ni modifica valores.
- Hero AVIF con fallback WebP y presupuestos de peso en build:public. El hosting
  debe servir todos los assets del build; no publicar sólo un HTML suelto.
- No cambia configuración de analítica, indexación o versión de condiciones.
- Evidencia y límites: [calidad](WEB_QUALITY_2026-10-26.md). No acredita pagos,
  entregabilidad, Web Vitals reales ni certificación integral de accesibilidad.

## 2026-10-26 — Descubrimiento, captación y preparación jurídica

- Repositorio: `pagina_pos`, bloque `codex/web-growth-legal` desde `ad3f8c6`.
- Consumidores: despliegue comercial, portal de registro/cuenta/pago y los chats
  que mantengan contratos de API, correo, suscripciones y condiciones del SaaS.
- Añade soluciones, guía, confianza y centro legal; header/footer compartidos y
  estilos de marca centralizados. Las URL de cuenta, API, SSO y códigos de plan
  se mantienen. No hay cambios HTTP del backend, permisos, datos ni migraciones.
- **Cambio de build:** la indexación pública ahora exige
  `PUBLIC_SITE_INDEXABLE=true`; usar `npm run build:public`. Preview/dev son
  noindex y el sitemap de preview está vacío. Los despliegues estáticos deben
  recibir el artefacto correcto, no solo cambiar variables después del build.
- GA4 requiere ID público, `PUBLIC_ANALYTICS_REVIEWED=true`, build público,
  consentimiento, origen HTTPS canónico y ruta editorial sin query; sin
  ID no se carga etiqueta. No inicializar seguimiento en cuenta, tokens o pago.
- Los artículos legales `2026-09-01` conservan contenido y versiones; la API
  sigue siendo autoridad del catálogo. Tres borradores separados no tienen
  vigencia ni producen aceptaciones. No actualizar hashes/filas de DB con el
  baseline del artículo fuente. La adopción requiere nueva cadena versionada y
  su propio cambio canónico, después de resolver datos y condiciones pendientes.
- Los importes mensuales/anuales se mantienen. Ahorros corregidos por aritmética;
  «Más elegido» pasa a recomendación editorial y se retira el cargo de arranque
  de $150.000 no respaldado por el catálogo de referencia.
- Validación y límites: [QA](QA_WEB_GROWTH_2026-10-26.md). No acredita despliegue,
  indexación, audiencia conseguida, cobro real o dictamen jurídico.

La coordinación del producto SaaS sigue en
`pos_saas/docs/CROSS_BRANCH_COORDINATION.md`; su base es
`feature/saas-foundation`. Este repositorio web tiene historial independiente.

Compatibilidad con el plan de staging/marketing de `pos_saas` (base `adbde04`):
no se anuncian cobros Bre-B ni entrega productiva acreditada. No se crea otro
checkout. Las URL con query no inicializan esta analítica; coordinar una política
de campañas UTM revisada antes de instrumentar atribución, sin datos personales.
Para poner en vigencia los textos nuevos aún faltan decisiones y publicación
versionada del control SaaS; los tres borradores no cambian la aceptación actual.

## 2026-11-14 — Dependencias del build Astro aisladas

Instalación pnpm congelada con nodeLinker: hoisted en pnpm-workspace.yaml. Evita resolver la
versión de cookie del SaaS padre al prerenderizar. Sin cambios de grafo/lock,
contrato, diseño ni ambiente. Compilación limpia y231 pruebas aprobadas; no
equivale a aceptación integrada de staging.


## 2026-11-17 — Acceso a Mi cuenta desde POS y visibilidad de contraseñas

- Retorno con PKCE S256/estado y código single-use60s, sin Bearer persistido ni
  cookies compartidas con Control. Destinos account/plans/fiscal y validación de
  la sesión/empresa/rol original en API. Main POS requiere Control033, endpoints
  portal-sso y `/auth/portal`; no equivale a un permiso de plataforma.
- Ojito compartido para login/configuración y las dos formas de acceso heredado.
  No cambia política ni contraseña. Formularios y pagos mantienen sus contratos.
- Astro check sin errores y160 pruebas de cuenta/retorno aprobadas. Publicación,
  navegación HTTPS y recepción de correos se documentan en el informe integrado
  del POS; esta entrada no acredita esas comprobaciones todavía.
- Cambios ajenos de Brand y pago/demo preservados fuera de este bloque.

