import type { ItemOpcionMultiple, Prueba, ValorOpcion } from "@/types/evaluacion";

/** Banco original v1: no cambiar reactivos ni rúbrica bajo este identificador. */
export const LIDERAZGO_COORDINACION_ID = "liderazgo_coordinacion_v1";
export const COMPETENCIAS_LIDERAZGO: Record<string, string> = {
  prioridades_agenda: "Organización y prioridades",
  supervision_desarrollo: "Supervisión y desarrollo",
  comunicacion_familias: "Comunicación con familias",
  conflictos_colaboracion: "Conflictos y colaboración",
  seguridad_limites: "Seguridad y límites",
  indicadores_mejora: "Seguimiento y mejora",
};

function caso(id: string, subarea: string, enunciado: string, opciones: [string, string, string, string]): ItemOpcionMultiple {
  const letras: ValorOpcion[] = ["A", "B", "C", "D"];
  return { id, tipo: "opcion_multiple", subarea, enunciado, opciones: opciones.map((etiqueta, index) => ({ valor: letras[index], etiqueta })) };
}

export const LIDERAZGO_COORDINACION: Prueba = {
  id: LIDERAZGO_COORDINACION_ID,
  nombre: "Liderazgo y coordinación de equipos",
  tipo: "juicio_profesional",
  instrucciones: "Lee cada situación y elige la primera actuación más adecuada para coordinar un servicio profesional. Selecciona una opción por caso. Son escenarios originales de Microrealidades con una rúbrica orientativa; no constituyen una prueba estandarizada ni una certificación de liderazgo.",
  subareas: Object.keys(COMPETENCIAS_LIDERAZGO),
  items: [
    caso("lc01", "prioridades_agenda", "Dos terapeutas avisan que no podrán acudir y varias familias ya están en camino. ¿Cuál sería tu primera actuación?", [
      "Pedir al equipo presente que absorba todas las sesiones y revisar la sobrecarga al terminar el día.",
      "Revisar prioridades y capacidad segura, acordar coberturas competentes y comunicar los cambios a las familias afectadas.",
      "Cancelar toda la jornada para no dedicar tiempo a reorganizar cada caso.",
      "Esperar a que lleguen las familias para decidir según quién reclame primero.",
    ]),
    caso("lc02", "prioridades_agenda", "Debes coordinar la sucursal y atender 18 sesiones semanales. Las tareas de supervisión se están acumulando. ¿Qué plan propones?", [
      "Mantener todas las citas y completar la coordinación fuera del horario, sin revisar la carga.",
      "Suspender las reuniones de seguimiento hasta que disminuya la demanda.",
      "Delegar toda la supervisión a la persona con más antigüedad, sin acordar alcance ni revisión.",
      "Estimar cargas, reservar tiempos de coordinación, delegar tareas con responsables y revisar capacidad con la dirección.",
    ]),
    caso("lc03", "prioridades_agenda", "Durante una reunión administrativa surge una situación que podría comprometer la seguridad de una persona usuaria. ¿Qué priorizas?", [
      "Interrumpir la tarea no urgente, activar el protocolo pertinente y asegurar atención competente antes de retomar la reunión.",
      "Terminar la reunión para no alterar la agenda del equipo.",
      "Pedir que el incidente se trate solo por correo al finalizar el turno.",
      "Resolverlo personalmente sin consultar el protocolo ni a responsables competentes.",
    ]),
    caso("lc04", "prioridades_agenda", "La dirección cambia una prioridad y afecta compromisos ya acordados con el equipo. ¿Cómo organizas el ajuste?", [
      "Cambiar la agenda y dejar que cada persona descubra las modificaciones.",
      "Aceptar todos los plazos anteriores y nuevos para evitar una conversación difícil.",
      "Aclarar la prioridad, revisar impactos con el equipo, renegociar compromisos y confirmar responsables y fechas.",
      "Mantener el plan anterior sin comunicar a la dirección las dificultades.",
    ]),
    caso("lc05", "prioridades_agenda", "La demanda supera los horarios disponibles y una familia pide trato preferente por conocer a un directivo. ¿Qué haces?", [
      "Concederle el primer lugar para proteger la relación institucional.",
      "Aplicar criterios transparentes de prioridad y capacidad, explicar alternativas y revisar la espera de manera consistente.",
      "Asignar lugares únicamente según insistencia telefónica.",
      "Prometer una cita próxima aunque aún no exista capacidad confirmada.",
    ]),
    caso("lc06", "supervision_desarrollo", "Se incorpora una terapeuta con poca experiencia en un procedimiento utilizado en la sucursal. ¿Cómo organizas su inicio?", [
      "Revisar competencias y límites, acordar acompañamiento competente y observar la práctica antes de ampliar autonomía.",
      "Asignarle de inmediato los casos más complejos para acelerar su aprendizaje.",
      "Entregarle los manuales y considerar terminada la inducción.",
      "Evitar todo contacto con usuarios indefinidamente, sin un plan de aprendizaje.",
    ]),
    caso("lc07", "supervision_desarrollo", "Observas dificultades repetidas al registrar avances. ¿Cómo das retroalimentación?", [
      "Comentar el error frente a todo el equipo para que sirva de advertencia.",
      "Pedir que mejore su actitud, sin revisar registros concretos.",
      "Conversar en privado con ejemplos observables, escuchar obstáculos y acordar una mejora verificable con seguimiento.",
      "Corregir tú todos los registros sin explicar qué debe cambiar.",
    ]),
    caso("lc08", "supervision_desarrollo", "Quieres delegar el seguimiento de materiales a una integrante del equipo. ¿Qué acuerdo favorece una delegación responsable?", [
      "Pedirle que se encargue y resolver las dudas solo si aparece un problema grave.",
      "Revisar cada decisión menor sin permitirle organizar la tarea.",
      "Delegar la responsabilidad sin darle acceso a la información necesaria.",
      "Acordar objetivo, recursos, facultades y límites, fecha de revisión y señales para solicitar apoyo.",
    ]),
    caso("lc09", "supervision_desarrollo", "Una persona del equipo incumple acuerdos de seguimiento. Antes de concluir que no está comprometida, ¿qué haces?", [
      "Compararla públicamente con sus compañeros más cumplidos.",
      "Revisar hechos y carga de trabajo, escuchar su perspectiva y acordar apoyos, expectativas y fechas de revisión.",
      "Reasignarle todas sus tareas sin conversar sobre lo que ocurre.",
      "Dejar de pedirle seguimiento para evitar tensión.",
    ]),
    caso("lc10", "supervision_desarrollo", "La sucursal dispone de un pequeño presupuesto de capacitación. ¿Cómo decides su uso?", [
      "Priorizar necesidades observadas del servicio, acordar objetivos de aprendizaje y revisar después su aplicación.",
      "Elegir únicamente el curso que más te interesa personalmente.",
      "Repartir cursos al azar para que nadie cuestione la decisión.",
      "Considerar que asistir a cualquier curso demuestra por sí solo competencia para nuevas funciones.",
    ]),
    caso("lc11", "comunicacion_familias", "Una familia expresa enojo por cambios frecuentes de horario. ¿Cómo inicias la conversación?", [
      "Explicar primero todos los problemas internos para justificar al equipo.",
      "Prometer que nunca volverá a ocurrir, aunque no puedas garantizarlo.",
      "Pedir que espere a tranquilizarse antes de escuchar lo sucedido.",
      "Escuchar y reconocer el impacto, verificar los hechos y acordar un canal y un plazo concreto de respuesta.",
    ]),
    caso("lc12", "comunicacion_familias", "Una familia pide que garantices un resultado terapéutico para continuar en el servicio. ¿Cómo respondes?", [
      "Garantizar el resultado para conservar su confianza.",
      "Evitar hablar de límites porque podría desanimarla.",
      "Aclarar alcances y límites con el profesional responsable, acordar objetivos revisables y comprobar que la información se comprendió.",
      "Compartir resultados de otras familias como prueba de lo que ocurrirá en su caso.",
    ]),
    caso("lc13", "comunicacion_familias", "Una terapeuta dejará la sucursal y habrá un cambio de profesional. ¿Qué organiza mejor la continuidad?", [
      "Planificar con responsables y familia una transición informada, compartir solo lo autorizado y confirmar acuerdos de continuidad.",
      "Cambiar al profesional en la agenda sin explicar el motivo ni el proceso.",
      "Enviar todo el expediente a cualquier persona que pueda cubrir el horario.",
      "Esperar a que la familia pregunte antes de preparar la transición.",
    ]),
    caso("lc14", "comunicacion_familias", "Una familia informa dificultades para sostener horarios y pagos y teme perder la continuidad del servicio. ¿Qué actuación corresponde a tu coordinación?", [
      "Prometer descuentos y cambios de horario sin tener facultades ni capacidad confirmadas.",
      "Escuchar las barreras, explicar opciones verificadas y coordinar acuerdos con responsables, cuidando la continuidad y la confidencialidad.",
      "Comunicar sus dificultades económicas a todo el equipo para que cada persona opine.",
      "Cerrar la conversación porque la coordinación no debe participar en ningún acuerdo operativo.",
    ]),
    caso("lc15", "comunicacion_familias", "Notas que una familia no está comprendiendo las instrucciones habituales de comunicación. ¿Qué propones?", [
      "Repetir el mismo documento con mayor insistencia.",
      "Asumir que no está interesada porque no responde como esperas.",
      "Cambiar unilateralmente sus acuerdos sin confirmar lo que necesita.",
      "Explorar barreras, adaptar el formato o apoyo de comunicación y confirmar con la familia que los acuerdos sean claros.",
    ]),
    caso("lc16", "conflictos_colaboracion", "Dos profesionales sostienen un desacuerdo que ya afecta la coordinación. ¿Cuál es tu primera intervención?", [
      "Elegir la versión de quien tenga más antigüedad.",
      "Pedirles que no hablen del tema aunque siga afectando el servicio.",
      "Escuchar sus perspectivas en un espacio adecuado, distinguir hechos y necesidades y acordar acciones y seguimiento.",
      "Publicar el desacuerdo en el grupo general para que el resto del equipo vote.",
    ]),
    caso("lc17", "conflictos_colaboracion", "Una integrante advierte que una decisión tuya podría generar un error de coordinación. ¿Cómo respondes?", [
      "Pedir que no cuestione decisiones delante de otras personas.",
      "Agradecer la alerta, revisar la información y ajustar o explicar la decisión sin represalias por plantear el riesgo.",
      "Mantener la decisión para no perder autoridad y revisarla solo si hay consecuencias.",
      "Transferirle toda la responsabilidad de lo que ocurra por haberlo señalado.",
    ]),
    caso("lc18", "conflictos_colaboracion", "El equipo percibe favoritismo al repartir horarios. ¿Qué respuesta permite revisar esa preocupación?", [
      "Explicitar criterios pertinentes, revisar la distribución y las necesidades justificadas y corregir inconsistencias con seguimiento.",
      "Afirmar que todas las decisiones son equitativas sin revisar datos.",
      "Dar mejores horarios a quienes expresen mayor conformidad con la coordinación.",
      "Asignar siempre horarios idénticos aunque existan funciones o necesidades distintas.",
    ]),
    caso("lc19", "conflictos_colaboracion", "En una reunión se descalifica personalmente a una integrante. ¿Qué haces?", [
      "Permitirlo hasta terminar para no interrumpir la discusión.",
      "Responder con otra descalificación para mostrar que no lo toleras.",
      "Eliminar toda posibilidad de discutir desacuerdos profesionales en reuniones futuras.",
      "Detener la descalificación, restablecer límites de respeto y encauzar el problema con hechos y un procedimiento de seguimiento.",
    ]),
    caso("lc20", "conflictos_colaboracion", "Debes revisar una queja sobre una persona con la que tienes una relación personal cercana. ¿Cómo procedes?", [
      "Resolver personalmente porque la conoces mejor que otras personas.",
      "Desestimar la queja para proteger la cohesión del equipo.",
      "Declarar el posible conflicto de interés y solicitar una revisión imparcial conforme al procedimiento institucional.",
      "Comentar informalmente la queja con amistades para obtener una opinión externa.",
    ]),
    caso("lc21", "seguridad_limites", "Se reporta un incidente de seguridad durante la atención. ¿Qué secuencia priorizas?", [
      "Esperar a conocer todas las responsabilidades antes de atender la situación.",
      "Proteger a las personas, activar atención y protocolos pertinentes, comunicar a responsables y documentar hechos y seguimiento.",
      "Buscar primero a quién sancionar y después registrar lo sucedido.",
      "Resolverlo únicamente de manera verbal para no dejar antecedentes.",
    ]),
    caso("lc22", "seguridad_limites", "Una persona administrativa solicita acceso completo a expedientes para preparar un reporte de horarios. ¿Qué decides?", [
      "Definir qué datos operativos necesita y facilitar solo el acceso autorizado mínimo, evitando contenido clínico innecesario.",
      "Entregar acceso completo porque pertenece a la misma institución.",
      "Enviar copias de los expedientes a su correo personal para facilitar el trabajo.",
      "Compartir las credenciales de otra persona para no tramitar accesos.",
    ]),
    caso("lc23", "seguridad_limites", "Te piden autorizar una intervención que excede tu formación y la experiencia disponible del equipo. ¿Qué haces?", [
      "Autorizarla para no perder la oportunidad de atención.",
      "Basarte solo en la confianza personal en quien la propone.",
      "Buscar una explicación breve en internet y asumir que eso sustituye la formación necesaria.",
      "Reconocer los límites, solicitar valoración o supervisión competente y acordar una alternativa segura antes de autorizar.",
    ]),
    caso("lc24", "seguridad_limites", "Encuentras sesiones registradas como realizadas que no coinciden con las evidencias disponibles. ¿Cómo actúas?", [
      "Ajustar los datos para que coincidan con la meta mensual.",
      "Borrar los registros sin documentar la revisión.",
      "Verificar los hechos, corregir mediante un procedimiento trazable e informar a responsables para prevenir recurrencias.",
      "Ignorar la diferencia si no cambia significativamente el total del mes.",
    ]),
    caso("lc25", "seguridad_limites", "El equipo reporta cansancio sostenido y errores asociados con sobrecarga. ¿Qué respuesta corresponde a la coordinación?", [
      "Revisar carga y condiciones de trabajo, acordar apoyos y ajustes viables y dar seguimiento a seguridad y capacidad del servicio.",
      "Pedir mayor esfuerzo como única medida para sostener los indicadores.",
      "Interpretar el reporte como falta de vocación sin explorar las condiciones.",
      "Reducir controles de calidad para que las tareas se terminen más rápido.",
    ]),
    caso("lc26", "indicadores_mejora", "Dos hojas de cálculo muestran totales diferentes de sesiones realizadas en la misma semana. ¿Qué haces antes de presentar el reporte?", [
      "Elegir el total más alto para mostrar mejores resultados.",
      "Verificar definiciones, periodo, duplicados y fuentes, y documentar la conciliación antes de interpretar los datos.",
      "Promediar ambos totales sin revisar de dónde vienen.",
      "Solicitar al equipo que ajuste sus registros para igualar el reporte anterior.",
    ]),
    caso("lc27", "indicadores_mejora", "Una semana hubo 20 cancelaciones de 100 citas y otra 30 de 200. ¿Qué lectura inicial es más adecuada?", [
      "La segunda semana necesariamente empeoró porque hubo más cancelaciones en números absolutos.",
      "Las semanas son equivalentes porque ambas tuvieron cancelaciones.",
      "La segunda semana demuestra por sí sola que la coordinación fue más eficaz.",
      "La proporción pasó de 20% a 15%; conviene revisar contexto y causas antes de atribuir el cambio a una intervención.",
    ]),
    caso("lc28", "indicadores_mejora", "Quieres introducir un nuevo procedimiento de agenda. ¿Cómo revisarías si conviene extenderlo?", [
      "Implementarlo en toda la sucursal y considerar cualquier dificultad como resistencia del equipo.",
      "Evaluarlo solo por el número de sesiones, sin considerar accesibilidad ni continuidad.",
      "Acordar un piloto y medidas de seguimiento, recoger experiencias de equipo y familias y revisar efectos antes de ampliarlo.",
      "Cambiar el procedimiento cada semana sin registrar qué se modificó.",
    ]),
    caso("lc29", "indicadores_mejora", "Existen acuerdos operativos pendientes, pero nadie sabe quién debe completarlos. ¿Qué herramienta de seguimiento propones?", [
      "Un registro con tareas, responsables, fechas y revisión, que use solo los datos necesarios y permita escalar bloqueos.",
      "Un grupo abierto con expedientes completos para que todas las personas conozcan cada caso.",
      "Una lista sin responsables para que las tareas se atiendan voluntariamente.",
      "Una clasificación pública de personas con retrasos, sin registrar obstáculos ni apoyos.",
    ]),
    caso("lc30", "indicadores_mejora", "Recibes opiniones positivas de 31 de 100 familias invitadas a una encuesta. ¿Cómo presentas ese resultado?", [
      "Afirmar que todas las familias están satisfechas porque las respuestas recibidas fueron positivas.",
      "Informar cuántas respondieron y las limitaciones de participación, y contrastar los resultados con otras fuentes pertinentes.",
      "Descartar las opiniones recibidas porque no respondió la totalidad de las familias.",
      "Usar el resultado para clasificar automáticamente el desempeño individual de cada terapeuta.",
    ]),
  ],
};
