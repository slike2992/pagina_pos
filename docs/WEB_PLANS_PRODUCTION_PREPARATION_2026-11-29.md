# Candidata productiva de planes — 2026-11-29

La candidata parte de develop `072b2dae967f8f38f60bd0193574e7073245355c`.
Su diferencia de aplicación con main es la presentación de cinco usuarios en
Profesional, Profesional FE y la comparación. Los precios y códigos se conservan.

El release se prepara en `/opt/cripton/web-production/releases/<sourceCommit>`
desde un archivo Git de ese mismo commit. Se rechaza un destino existente.
Se usan Node24, pnpm11.25.0 y el lock congelado; `build:public` ejecuta Astro
check/build, pruebas SEO/consentimiento/formularios y auditoría de rendimiento.
Después se ejecuta la suite completa `test:web` antes de copiar dist al release.
Los resultados efectivos se registran en los logs y evidencia de preparación.

El perfil se conserva del BUILD-MANIFEST productivo
`6be508efcf53c30fa81d15fd3d4a8a284f2f06f2`, SHA256
`064d8e5ca52c3366bff5312d5eb888e82746186c44227379f551bab55d9459cc`:

| Dato | Valor preservado |
| --- | --- |
| Web / API / POS | `https://cripton.com.co` / `https://api.cripton.com.co` / `https://pos.cripton.com.co` |
| Indexación | `true`, mediante `build:public` |
| Teléfono oficial | `573124433217` |
| Registro | `2026-11-28-contacto-reg-prod` |
| Contrato | `2026-11-28-contacto-prod` |
| SHA256 JSON canónico registro | `af3346734a0e6e2b7ac9d012c64625be0defb0d123cc5254d74150e726092ee4` |
| SHA256 JSON canónico contrato | `18427eb8eaf5ada56907065796d266d56a7268f3fb87c9ee04221214f8a1e9c4` |

Las fuentes legales deben coincidir byte a byte con las del build productivo
anterior y las páginas legales generadas deben conservar sus hashes. El nuevo
manifiesto identifica el commit, archivo fuente y hashes de todos los archivos
estáticos de la candidata. No se incluyen claves ni archivos de entorno.

La preparación no modifica Caddy, DNS, enlaces activos, servicios, SaaS ni bases
de datos. Los checks de PR separan staging y producción y no despliegan. El
integrador coordina la compatibilidad de capacidades Control042, la integración
en main y la activación posterior, comprobando el manifiesto real. La preparación
estática no acredita aceptación pública, pagos, correo ni habilitación fiscal.
