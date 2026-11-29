# Publicación web y continuidad de desarrollo — 2026-11-29

La web comercial está publicada en https://cripton.com.co con HTTPS normal y
certificado gratuito Let's Encrypt. `www` redirige al dominio principal
conservando ruta y consulta. https://staging.cripton.com.co conserva su perfil,
datos de prueba y endpoints Sandbox; no se sustituyó por producción.

## Corte publicado

- Build ejecutado: `6be508efcf53c30fa81d15fd3d4a8a284f2f06f2`, perfil productivo.
- Manifiesto: `064d8e5ca52c3366bff5312d5eb888e82746186c44227379f551bab55d9459cc`.
- Candidata congelada: `1d5002f875cbf4327431dc380fd380a65d6f764a`, con el mismo
  código de aplicación y documentación posterior.
- [PR1](https://github.com/slike2992/pagina_pos/pull/1), integrado por rebase
  estándar de GitHub en `0070986995bbf6d6b2af2b4bf058cc6324e692d8`. Conservó los
  checks de ambos perfiles, historia lineal y protecciones, sin force-push.
- Árbol de ese main y candidata idéntico:
  `53f476539106d9d3c6f46fcb5f90b2cf0c7dba46`.

Codex comprobó la web pública, planes, enlaces de acceso y el registro integrado:
aceptación de la versión productiva, verificación recibida en Gmail,
aprovisionamiento y correo separado de configuración de contraseña con enlace
productivo funcional. Esto no equivale a un cobro real o una sesión administrativa
MFA aprobada. El integrador conserva esas comprobaciones y sus pendientes en el
informe SaaS `docs/QA_PRODUCTION_PUBLICATION_2026-11-29.md`.

## Ramas sin pérdida de historia

`main` representa producción. `codex/pagina-pos-landing` es la integración web y
`develop` prepara la siguiente versión. `release/1.0.0` conserva la candidata
original, no un checkout de marketing ni una copia con datos de clientes.

El rebase del PR genera SHA distintos para los commits publicados. Para conservar
también los originales y permitir que main sea ancestro de las próximas
candidatas, se creó el merge de historia
`d0776c91273ca13e60528f23dbd0692a749c151a`: une la integración original y el main
publicado sin diferencias de archivos. Integración y develop se actualizaron a
ese corte por fast-forward; diff, índice y status locales se conservaron.

No se reescribieron commits ni se incorporó el trabajo ajeno de marca/marketing.
Las notas de publicación se revisan desde una rama basada directamente en main;
la integración debe recibir después el main publicado, conservando su historia.
Antes de preparar otra versión, consultar remotos, ancestry y el diario
`CROSS_BRANCH_CHANGES.md`. El comprobador del SaaS usa otra base y no se ejecuta
como si `feature/saas-foundation` existiera en este repositorio web.

Los commits de documentación no despliegan. La versión realmente servida se
comprueba con el manifiesto del host, no sólo con el nombre de una rama.
No se cambiaron componentes, estilos, scripts cliente, contratos HTTP,
documentos legales aceptados, bases, claves o perfiles por esta reconciliación.
