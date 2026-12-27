# Guía del repositorio · ERP INNOVASAL / Cuentas por Cobrar

- Antes de planificar, implementar o evaluar cualquier funcionalidad, lee [Documentacion/Stack.md](Documentacion/Stack.md) y respeta el stack, las capas y la regla de no añadir dependencias sin aprobación.
- Limita el trabajo al entregable autorizado y preserva cambios ajenos.
- Trabaja en local; sin commit, push, publicación ni migraciones en destinos compartidos sin autorización expresa.
- Reglas: [núcleo](Documentacion/Reglas-ERP-INNOVASAL.md) (SPEC, `R-DATOS-*`, cierre) y [módulos](Documentacion/Reglas/) con IDs `R-*`. Lee solo lo que tu tarea requiere.

| Si tu tarea es… | Lee |
| --- | --- |
| **SOL** · analizar y preparar SPEC | Stack + núcleo de Reglas + módulo afectado |
| **TERRA** · implementar y verificar | Stack + núcleo + módulo + evidencia y cierre (§4) |
| **Luna** · implementar o revisar UI/UX | Stack + núcleo + [skill de diseño](.agents/skills/skill-frontend-design-innovasal/SKILL.md) + módulo |
| **Luna** · solo mockup | Stack + skill de diseño + módulo |

Para auditoría visual, consulta también [anti-ui-slop](.agents/skills/anti-ui-slop/SKILL.md) como complemento. Prevalece el sistema de diseño INNOVASAL; no se requieren servicios externos ni ejecutar scripts de la skill.

Para auditoría técnica de interfaces, consulta [web-design-guidelines](.agents/skills/web-design-guidelines/SKILL.md) como complemento del sistema de diseño INNOVASAL y de anti-ui-slop.

