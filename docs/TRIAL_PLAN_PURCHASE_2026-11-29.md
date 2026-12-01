# Compra de otro plan durante la prueba — preparación web

Checkout aislado `artifacts/web-trial-plan-purchase-20261129`, rama
`codex/web-trial-plan-purchase-20261129`, base web develop
`f9ef100c7a7fc038837735b71a0da59eec5817a9`. Este bloque no edita el checkout raíz
pagina_pos ni implementa API, POS, Control o SQL. La entrega Git se limita a un
commit propio y push de esta rama; no integra develop/main ni realiza despliegue.

## Recorrido

Mi cuenta mantiene el plan de prueba y sus fechas. La sección «Plan que vas a
contratar» muestra la elección confirmada y permite preparar otra desde el
catálogo existente, con o sin FE y en ambas direcciones. Cambiar el selector no
envía una mutación. «Elegir este plan» guarda la elección y vuelve a consultar el
contrato; el usuario revisa la oferta efectiva antes de aceptar y pagar.

El precio mostrado por el catálogo identifica una opción; el precio de compra
confirmado procede de choice y de la oferta contractual. Se paga el valor completo
del destino, sin prorratear desde el precio de la prueba. La web no cambia el plan,
las prestaciones activas o los datos al seleccionar. Tras preparar un checkout,
el POS compatible reserva la capacidad del destino durante el pago. El integrador
valida esa reserva y la conversión posterior; no las acredita la presentación web.

## Contrato HTTP recibido del integrador

GET `/v1/me/subscription/trial-purchase` devuelve subscriptionId, trialPlan,
choice (revision, planCode, planName, priceId, amountMinor, COP y billingInterval),
canSelect, canCheckout, blockingReason, resources, currentOrder y converted.
Resources exige exactamente users.max, branches.max, registers.max e items.max, con uso,
límite nullable, origen plan/override y fits. No se interpreta un límite cero como
ilimitado. Los flags del servidor gobiernan la selección y el pago; la UI también
bloquea una respuesta que declara un recurso no compatible. Fits debe coincidir
con uso <= límite (null significa ilimitado), amountMinor debe ser positivo y una
vista converted no puede autorizar checkout. La revisión0 es válida y se envía
explícitamente; null sólo representa ausencia de vista en memoria, nunca una
revisión recibida por HTTP.

PUT a la misma ruta envía `{targetPlanCode, expectedRevision}` y usa una clave de
idempotencia por cuerpo. Devuelve la misma vista; un409 muestra el mensaje sin
seguir con el estado anterior. Un fallo ambiguo exige GET explícito antes de
reintentar y conserva la clave si el cuerpo/revisión no cambiaron. No hay reenvíos
automáticos ni cancelación implícita de órdenes/enlaces de Wompi.

POST `/v1/me/subscription/trial-checkout` conserva `{subscriptionId}` y añade
`purchaseRevision` desde la elección actual. Se mantiene su idempotencia en un
fallo ambiguo con la misma elección; otra elección requiere una clave diferente.
La respuesta valida origen/retorno Wompi, vencimiento, moneda e importe completo
contra la elección revisada. No se envía un importe calculado por el cliente.

## Contrato, Control y concurrencia

Una elección guardada invalida el contrato comercial en memoria y su continuación
de checkout, consulta el contrato fresco y contrasta plan/priceId/importe/mercado.
Las constancias antiguas siguen consultándose con su evidencia original. La
aceptación gratuita del acuerdo operativo sigue permitiendo POS sin comprar.
Un formulario contractual abierto o aceptación pendiente impide elegir/refrescar;
la respuesta de selección tampoco reemplaza un borrador editado mientras esperaba.

«Actualizar elección y capacidades» consulta GET y el catálogo para comprobar
excepciones centrales, sin escribir en Control. Se conserva la prueba actual y
se explica el uso que supera un límite; no existe ninguna acción de borrado de
datos para forzar una compra inferior. Un pago cobrable o cargo sin resolver sólo
permite cambiar cuando canSelect lo confirma, aunque su fecha local parezca pasada.

Todas las respuestas y JSON diferidos se ligan a token, tenant, subscriptionId,
objeto de sesión y generación. Un401 actual cierra la sesión; uno tardío no cierra
una sesión posterior. Un member no consulta la vista comercial ni envía PUT o
checkout. No se persiste elección, identidad o credenciales en storage.

## Verificación y límites

Node24.22.1 y pnpm11.25.0, dependencias aisladas y lock congelado. Las suites de
cuenta/contrato prueban ambas direcciones, no mutación por selector, conservación
de prueba/fechas, recursos y overrides, bloqueo por pago, revisión y oferta vieja,
importe de checkout, conflictos, doble clic, idempotencia, formulario abierto y
respuestas tardías de otra membresía. Los dobles de DOM/HTTP no llaman a Wompi.

Los logs de ejecución de este checkout están en `.logs/trial-purchase-*.log`.
Resultado final: Astro check100 archivos sin errores, advertencias o hints;
build de staging38 páginas; suite completa850/850,0 fallos; cuenta/contrato
enfocados438/438. Se cubren también el bloqueo informativo de selección con
checkout reutilizable, el retorno desde POS y la recuperación inmediata del
selector al cerrar el contrato. `git diff --check` aprobado.
El perfil de QA usa exclusivamente URLs de staging, revisión legal QA actual e
indexación false. No se utilizaron VM o navegador por instrucción expresa. No
se afirma aceptación conectada de SaaS, Control, POS, SQL o proveedor, ni cambios
de producción; esas comprobaciones permanecen con el integrador.

## Entrega y validación conectada pendiente

Los trece archivos preparados coincidieron por SHA256 con la evidencia local de
850/850 pruebas antes de esta actualización documental. No se modificó después
el código de aplicación o las pruebas para la entrega Git. Los logs y huellas de
archivo del worktree quedan en `.logs/trial-purchase-handoff.json`; no se publican
archivos de entorno, dependencias, dist o temporales como fuente del release.

Quedan pendientes el build Ubuntu del commit entregado y el recorrido de usuario
en navegador con la API, Control y POS conectados. Deben verificar compra en ambas
direcciones, excepciones centrales, pago reutilizable frente a selección bloqueada,
oferta/aceptación del destino, conservación de datos y el cierre de la conversión.
La validación estática y simulada de esta web no certifica esas comprobaciones.
Esta entrega no usa VM ni navegador ni modifica producción.

## Reconstrucción del perfil de staging

Desde un checkout limpio del commit entregado, con Node24 y pnpm11.25.0:

```sh
pnpm install --frozen-lockfile
env ASTRO_TELEMETRY_DISABLED=1 \
  PUBLIC_SITE_URL=https://staging.cripton.com.co \
  PUBLIC_SAAS_API_URL=https://api-staging.cripton.com.co \
  PUBLIC_POS_URL=https://pos-staging.cripton.com.co \
  PUBLIC_REGISTRATION_LEGAL_VERSION=2026-11-28-contacto-reg-qa \
  PUBLIC_WHATSAPP_NUMBER=573124433217 \
  PUBLIC_SITE_INDEXABLE=false PUBLIC_LEGAL_DRAFT_PREVIEW=false \
  PUBLIC_ANALYTICS_REVIEWED=false PUBLIC_GA_MEASUREMENT_ID='' \
  PUBLIC_GOOGLE_SITE_VERIFICATION='' pnpm qa:web
```

Equivale a check/build/test:web con un único perfil; salida `dist/`, sin activar
el sitio. `build:public` fuerza indexación y corresponde al artefacto público de
producción, no al staging anterior. La matriz de perfiles vigente está en
`.github/workflows/ci.yml`: no despliega. El push de esta rama aislada no inicia
CI automáticamente con sus filtros actuales; una ejecución posterior de CI es
una evidencia adicional, no parte de las850 pruebas locales ya realizadas.

## Archivos de esta preparación

- Aplicación: `src/pages/cuenta.astro`, `src/lib/trial-purchase.ts` (nuevo),
  `src/lib/customer-contract.ts`, `src/lib/subscription-trial.ts`.
- Pruebas: `scripts/account-plans.test.mjs`, `scripts/customer-contract.test.mjs`,
  `scripts/account-payment-source.test.mjs`, `scripts/customer-support.test.mjs`,
  `scripts/customer-billing.test.mjs` y `scripts/trial-purchase-fixture.mjs` (nuevo).
  Soporte/cobros y sus fixtures se adaptan al controlador de cuenta compartido;
  no cambian sus endpoints ni su comportamiento de producto.
- Documentación: este documento (nuevo), `README.md` y `docs/CROSS_BRANCH_CHANGES.md`.
