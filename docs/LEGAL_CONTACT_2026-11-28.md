# Contacto oficial y versiones legales del 28 de noviembre

## Publicación nativa posterior a la entrega

Web6be508efcf53 fue compilada y auditada en Ubuntu con777 pruebas por perfil;
el artefacto staging quedó publicado, indexablefalse, manifiesto
8c75dcdf59b4a9603037e01f5a56d48c647448959897c047552b8264e949cf87.
La preparación inicial omitió capacidades previas en su manifiesto y el
verificador la rechazó antes de activar; se completó la unión de capacidades
preexistentes y sidecar, conservando todos los hashes de archivos.
El artefacto productivo indexabletrue quedó preparado, sin publicación,
manifiesto064d8e5ca52c3366bff5312d5eb888e82746186c44227379f551bab55d9459cc.
SaaS3d429cbe0f5d adoptó ambas revisiones con historial/cohortes intactos y replay.
Codex confirmó el centro legal HTTPS y los enlaces tel/WhatsApp nuevos en web,
el mismo contacto en Control y el acceso POS a Mi cuenta. Producción pública
sigue pendiente del despliegue integral; no se acredita por este documento.

Lo siguiente conserva el alcance de la entrega local anterior al despliegue.

Trabajo directo y exclusivo en `pos_saas/artifacts/web-production-20261128`,
repositorio `pagina_pos`, base `1035a02258c06d0e92bb172b585fc3134928d710`.
Contacto oficial: `+573124433217`, visible como **+57 3124433217**.
Sin commit, push, VM, SQL, adopción ni publicación en este bloque.

## Fuentes canónicas recibidas

Main copió estos cuatro JSON exactos de SaaS. Web no modifica su prosa ni sus bytes.
Los cuatro archivos recibidos coinciden byte por byte con la fuente SaaS.
Se verificaron además 70 archivos tracked protegidos contra HEAD, respetando
la normalización de fin de línea de Git y los archivos inmutables `-text`.
Los textos canónicos usan la presentación espaciada `+57 312 443 3217`; el pie
comercial usa el display solicitado. Ambos identifican el mismo número.

| Archivo en `contracts/legal/` | Versión | SHA256 del JSON canónico |
| --- | --- | --- |
| `staging-contact-2026-11-28.json` | `2026-11-28-contacto-qa` | `51d9973d210e1363b6aaa4ca921458e337d629b872356275ec64728d339d6c5c` |
| `signup-contact-qa-2026-11-28.json` | `2026-11-28-contacto-reg-qa` | `5a90706d260ab36df8e4cb84de4e52d95712665e43edbd25c812e33c36f95050` |
| `production-contact-2026-11-28.json` | `2026-11-28-contacto-prod` | `18427eb8eaf5ada56907065796d266d56a7268f3fb87c9ee04221214f8a1e9c4` |
| `signup-production-contact-2026-11-28.json` | `2026-11-28-contacto-reg-prod` | `af3346734a0e6e2b7ac9d012c64625be0defb0d123cc5254d74150e726092ee4` |

SHA256 de archivo, fijados también en las pruebas, en el mismo orden:

```text
16144baa9505492abd52ebd8c22fe51be16a4b183fe398db710d51b7ae857208
06182a026c819e43911f23f7b6e49682e94f62e2769fb175515ba49f697e111f
3483e3aa46faf8a7031dc8aea6d09ca47ec044b957fb8f93851c809a3434b05a
c53d116c41a124bcc9712c7d6edc75efad76e4e0d9b4de00f18bed3a23e7e736
```

`signupLegalDigest` calcula las huellas sobre el JSON original, ordenando claves
de objetos y preservando arrays. No calcula sobre HTML o documentos enriquecidos.
Las pruebas comparan cada nuevo paquete con el anterior aplicando exclusivamente
los cambios de teléfono, versión y referencias a esas versiones.

## Selección actual y conservación

`contact-legal-versions.ts` contiene las constantes CURRENT. Los exports anteriores
de `registration-legal.ts` mantienen sus valores y funciones históricas.
`current-legal.ts` selecciona los enlaces activos y rechaza un build con
`PUBLIC_REGISTRATION_LEGAL_VERSION=2026-11-28-registro-prod`: ese selector está
archivado. El perfil productivo actual exige origen HTTPS exacto
`cripton.com.co` o `www.cripton.com.co`, API `https://api.cripton.com.co` y POS
`https://pos.cripton.com.co`. QA exige el origen de staging.

Centro legal, registro, Mi cuenta, pie, cookies y ConsentPanel comparten selección.
El registro comprueba los dos documentos/versiones/URLs del catálogo actual en
QA y producción. Mi cuenta fija versión y digest contractual por perfil, mantiene
la lectura privada de constancias históricas y no registra otra aceptación al
consultarlas. La API decide adopción, compatibilidad, aceptación y acceso operativo.

Cuatro rutas nuevas reutilizan `VersionedLegalDocument` y los validadores existentes.
Cada perfil añade dos documentos de registro y los tres documentos contractuales
íntegros; `/sla/` presenta sólo las siete secciones del ANS de los términos,
con la huella de sus términos completos. Se conservan DPA, cinco declaraciones,
versiones, rutas, librerías, paquetes y huellas anteriores; no hay cuarta aceptación.
Las páginas legales versionadas permanecen noindex y se generan en su propio perfil.

`contact.ts` comparte número oficial entre teléfono del pie, botón WhatsApp y
formulario comercial. El fallback ya usa el nuevo número. Un override de
`PUBLIC_WHATSAPP_NUMBER` normalizado debe coincidir con `573124433217`, o el build
falla. No envía mensajes ni acredita un perfil o activación de WhatsApp Cloud.
CI y `.env.example` fijan los nuevos valores para cada perfil.

El borrador `legal-review-2026-11-24.json`, sin aceptaciones, proyecta el contacto
actual. Los PDF y su manifest siguen intactos. Su prueba conserva el hash original
reconstruyendo la fuente histórica al revertir únicamente el teléfono; no sustituye
el hash ni afirma que los PDF anteriores tengan el contacto nuevo.
Las notas comerciales del 22 de noviembre remiten a su recibo original y distinguen
el contacto actual desde el 28. `docs/evidence/**`, JSON/PNG históricos y paquetes
anteriores permanecen sin modificar.

## Validación local

Node **24.22.1**, pnpm **11.25.0**. Comandos de cada perfil, con sus orígenes/API/POS
explícitos, `PUBLIC_WHATSAPP_NUMBER=573124433217`, indexación y borradores en false:

```sh
pnpm check
pnpm build
pnpm test:web
# Producción se conserva en una salida separada:
pnpm build --outDir .logs/contact-production-dist
# Para auditar esa salida: WEB_AUDIT_DIR=.logs/contact-production-dist
pnpm test:web
```

Astro check: 98 archivos, cero errores, advertencias o hints. Build de staging:
38 páginas; producción: 32 páginas. Suites completas: **777/777 en staging** y
**777/777 en producción**, incluyendo la matriz histórica de selectores y www.
Se prueban huellas de archivo/canónicas, diferencia limitada de paquetes, texto
íntegro y secciones ANS, enlaces actuales/archivados, tel/WhatsApp, rechazo del
override antiguo y del selector productivo archivado, catálogo obsoleto bloqueado,
contrato con hash discordante y consulta de constancia previa sin nueva aceptación.
Los controladores usan VM/DOM/HTTP simulados; no son aceptación integrada de API/SQL.

Navegador local sobre el build de staging en `http://127.0.0.1:44366/legal/`:
centro legal enlaza registro/SLA actuales; pie muestra +57 3124433217, tel y
WhatsApp correctos; navegación al SLA confirma versión, paquete, términos completos,
DPA y siete secciones, con presentación existente. No se pulsa tel/WhatsApp,
se envía formulario ni se registra una cuenta. En el perfil productivo local
(`http://127.0.0.1:44367/legal/`) se comprobó el centro legal y navegación a los
términos de registro actuales, huellas visibles, teléfono y enlaces a ANS/DPA.
No se infiere admisión productiva,
correo, cobro, SSO o emisión fiscal a partir de esta revisión.

Logs locales: `.logs/contact-check.log`, `contact-staging-build.log`,
`contact-staging-tests.log`, `contact-production-build.log` y
`contact-production-tests.log`. La publicación nativa, adopción y actualización
del manifiesto/verificador conjunto SaaS/web corresponden a Main y deben usar
las identidades nuevas indicadas arriba.

## Archivos del cambio

- Contacto/selección: `src/content/contact.ts`, `src/lib/registration-legal.ts`,
  nuevos `src/lib/{contact-legal-versions,current-legal,contact-legal}.ts`.
- UI existente: `src/components/{CustomerContract,SiteFooter,ConsentPanel}.astro`,
  `src/pages/registro/index.astro`, `src/pages/legal/{index,cookies}.astro`.
- Rutas nuevas: `src/pages/legal/versiones/2026-11-28-contacto-{qa,prod}/[document].astro`
  y `2026-11-28-contacto-reg-{qa,prod}/[document].astro`.
- Fuentes: los cuatro JSON nuevos de la tabla y el borrador24; `.gitattributes`
  protege los bytes recibidos.
- Validación: nuevo `scripts/contact-legal.test.mjs`, ampliaciones de
  `customer-contract.test.mjs`, `form-feedback.test.mjs`, `signup-trial-legal.test.mjs`
  y `legal-review.test.mjs`; `package.json` los incluye en `test:web`.
- Configuración: `.env.example`, `.github/workflows/ci.yml`.
- Documentación: README principal, docs README, CROSS_BRANCH_CHANGES, DEPLOYMENT_WEB,
  LEGAL_PRODUCTION, notas comerciales/auditoría y README de contenido/lib.
