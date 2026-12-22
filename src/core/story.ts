import type { Hero } from "./weapons.ts";

/**
 * Told before each level, in the order of the campaign.
 * Nobody knows what the entity is: no text may explain its name, origin or look.
 */
export const PROLOGUES: readonly (readonly string[])[] = [
  [
    "El Bastión era el último refugio del desierto.",
    "Su rey, al morir, le dio una sola orden a la máquina: «Que nadie muera».",
    "Entonces algo entró en ella. Desde ese día, nadie volvió a salir.",
  ],
  [
    "Detrás del portón vivían las familias. Las casas siguen en pie.",
    "La Campanera todavía llama a un refugio que ya no existe.",
  ],
  [
    "Bajo el arrabal descansaban los muertos.",
    "El ente no los dejó descansar: también a ellos los puso de pie.",
  ],
  [
    "Aquí se forjaban las armas que defendían a la gente.",
    "Ahora apuntan hacia adentro.",
  ],
  [
    "Los domingos había justas, y el pueblo entero gritaba un nombre.",
    "El Justador sigue corriendo. En las gradas ya no queda nadie.",
  ],
  [
    "La torre se heló cuando la máquina se llevó todo el calor a la forja.",
    "La Dama de Escarcha cuida a los que esperan turno, dormidos en el hielo.",
  ],
  [
    "A la carne la vence el tiempo. El metal, en cambio, obedece.",
    "El Herrero martilla cuerpos nuevos sin preguntar para quién son.",
  ],
  [
    "Antes del metal hubo pruebas. Algunas todavía respiran.",
    "La Quimera fue dos pacientes. Ninguno de los dos pudo irse.",
  ],
  [
    "El Astrónomo buscaba en el cielo de dónde había venido el ente.",
    "Dejó de anotar a mitad de una frase.",
  ],
  [
    "El trono está al final de los cables.",
    "El Rey Máquina lleva la corona, pero no es él quien da las órdenes.",
  ],
];

/** Told after the last boss. What became of the entity stays open. */
export const ENDINGS: Record<Hero, readonly string[]> = {
  sunrev: [
    "Libre por un momento, el Rey pregunta: «¿Murió alguien?».",
    "Sunrev se quita la máscara. Debajo hay metal, y también un rostro.",
    "Afuera, su sombra tarda un instante en seguirlo. Del ente, ni rastro.",
  ],
  magda: [
    "Libre por un momento, el Rey pregunta: «¿Murió alguien?».",
    "Magda no responde. Se arremanga: los primeros ya están despertando.",
    "Uno de ellos le cuenta que el ente no murió. Que solo se calló.",
  ],
  sibila: [
    "Libre por un momento, el Rey pregunta: «¿Murió alguien?».",
    "El ojo de Sibila se apaga. Por primera vez, no sabe qué va a pasar.",
    "Lo último que vio fue el trono vacío. Y al ente, en ninguna parte.",
  ],
};
