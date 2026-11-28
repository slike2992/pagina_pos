# Contenido y publicación

`solutions.ts` contiene cuatro recorridos editoriales distintos basados en
funciones del POS: ventas/caja, inventario, reportes y facturación electrónica.
Cada uno incluye uso, pasos, requisitos, límites, dudas y relación con otros
recorridos. No es una matriz de permisos ni reemplaza el catálogo comercial de
la API. Revisar producto, plan y condiciones antes de cambiar una afirmación.

No crear páginas casi idénticas por ciudad ni testimonios, cifras, reseñas,
certificaciones, clientes, garantías fiscales o capacidades sin evidencia.
La compra de FE no sustituye habilitación técnica y fiscal del emisor.

`legal-drafts.ts` es material de revisión. No importarlo al registro, al catálogo
jurídico activo ni al sitemap. El flag de preview controla su compilación y las
rutas mantienen noindex. Ningún borrador recoge aceptaciones.

Los términos vigentes conservan sus artículos y versión. La publicación de
versiones nuevas necesita snapshots, serialización/digest aprobados, historial,
activación y contrato de API; el baseline local no reemplaza esa cadena.

La revisión `2026-11-24` usa `legal-review-2026-11-24.json` como fuente única
para las tres vistas y los PDF. `docs/legal/history/manifest.json` preserva las
fuentes anteriores con SHA256; no contiene ni sustituye aceptaciones de clientes.
El estado `review-only` y los pendientes visibles impiden confundir preparación
con adopción. El RUT y los acuerdos privados de proveedores no forman parte del
repositorio. Publicar datos mínimos del proveedor no autoriza publicar esos soportes.

Precios: la portada conserva los seis importes existentes y calcula el ahorro
anual como doce mensualidades menos la anualidad. El catálogo efectivo de la API
gobierna el registro. Si cambia, revisar portada, datos estructurados, selección,
periodicidad y tests juntos; no ampliar capacidades solo en la publicidad.

Contacto oficial: `contact.ts` comparte +573124433217 para enlaces tel y WhatsApp.
Un override debe coincidir con ese destino. El borrador24 proyecta el nuevo
contacto; los PDF y su manifest conservan los bytes y la fuente histórica
reconstruida únicamente revirtiendo ese cambio de teléfono en las pruebas.
No hay aceptación vinculada a ese borrador. Los paquetes canónicos nuevos están
en `contracts/legal/*contact*-2026-11-28.json` y no se editan desde Web.
