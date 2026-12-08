# Administración de proveedores

La pertenencia autenticada determina la empresa para el listado, la ficha, la edición, los cambios de estado y las altas. El modelo actual de pertenencia representa al administrador de la empresa. Los permisos internos de INNOVASAL, los roles legados y el acceso a Cartera se evalúan por separado.

| Regla | PostgreSQL | Aplicación |
| --- | --- | --- |
| Identidad fiscal | Verifica formato, combinación NIT/DUI según tipo y unicidad de cada columna fiscal dentro de la empresa, también para fichas inactivas. | Normaliza como texto, comprueba coincidencias cruzadas NIT/DUI con bloqueos transaccionales por empresa e identificador, y mantiene tipo, NIT, DUI y NRC fuera de la edición. |
| Catálogos | Claves foráneas `RESTRICT` a empresa, tipo de persona, actividad y departamento. Municipio y distrito están referenciados por departamento y código. Se guardan códigos fiscales. | Exige valores activos para altas y nuevas selecciones. Comprueba municipio–distrito con el mapa territorial vigente. Permite conservar la actividad o el territorio histórico en edición cuando sus códigos se mantienen. |
| Estado | Estado activo y revisión cero por defecto. El historial referencia la ficha mediante FK `RESTRICT`. | Comprueba la revisión en el servidor. Guarda la transición y el historial de usuario, fecha UTC y estado en una sola operación transaccional de EF. Repetir el estado actual no agrega una transición. |
| Reutilización desde JSON | Conserva las restricciones de identidad con independencia del estado. | Si se identifica una ficha de la empresa, conserva sus datos y su estado. La previsualización y confirmación mantienen el vínculo con el usuario y la empresa de la carga. |

La migración aditiva asigna el estado inicial mediante un valor por defecto. El historial comienza con la primera transición realizada después de aplicarla. Las fichas conservan su identidad y autoría.
