# Bastión Cero: piloto

Run & gun 2D original, pixel art 16 bits, jugable en navegador, para la Gentleman Game Jam.
Los 10 niveles de la jam, con sus jefes, historia y tres finales. Consignas completas: `/mnt/c/Users/Jesus/Downloads/contra.txt`.
Estado: juego completo; publicado; falta que lo juegue una persona. Entrega en 3 días o menos desde el 2026-12-21. Lo marcado **(propuesto)** todavía no lo confirmó el usuario.

## Specs

- **S1 Alcance.** Usuario (L37): "Los 10 niveles", con entrega "En 3 días o menos". Reemplaza al alcance anterior, de 1 nivel. Publicar: "dale publicalo" (L62), que reemplaza a "Todavía no".
- **S2 Universo.** Usuario: "peleamos contra enemigos mejorados tecnologicamente en un escenario desiertico un castillo en medio de la nada con distintos ecenario medievales". Tono post-apocalíptico retro serio.
  - Ambiente. Usuario: "el fondo y la ambienta un poco darksoul el escenario". Gótico, ruinoso y melancólico, sin copiar lugares ni diseños de Dark Souls. Los fondos quedan más claros y brumosos que los personajes, para que Sunrev se lea.
  - Una máquina que se cree rey convierte gente en caballeros mecánicos; los tres entran a apagarla. Ver S24.
  - Edad. Usuario: "mas joven todo los personasjes no pasan de 30 años". Los tres son adultos de unos 24 años.
- **S3 Sunrev** (hombre). Usuario: "habilidad copiar una habilidad del enemigo por un cierto tiempo armamento y demas pero en lugar de mostrar al otro personaje sera una sombra de el"; "convocar a un enemigo derrotado por cierto tiempo"; "lo enmascarmos y lo vestimos de negro, arma unica una espada".
  - Aspecto elegido: máscara negra redonda con un aro dorado, como un eclipse; ropa negra de viajero del desierto, con capucha; espada medieval recta, negra con borde dorado encendido.
  - **(propuesto)** Sombras de óxido y estática, para no parecerse a Solo Leveling. Mucho daño de cerca; tiene que arriesgarse.
- **S4 Magda Trueno** (mujer). Usuario: "lanzar una explosion o granada que barra con los enemigos, soporte de vitalidad a aliados arma unica estilo amatrelladora".
  - Aspecto elegido: delgada y joven (usuario: "para la enfermera vamos a hacerlo mas delgada", "ok mas joven a la enfermera"); abrigo blanco sucio con cruz verde, trenza gris; mochila con frascos verdes que brillan; ametralladora pesada con cinta de balas.
  - **(propuesto)** La granada deja vida para quien juega; en cooperativo cura a los dos. Mucha vida, lenta.
- **S5 Sibila** (mujer). Usuario: "habilidad unica predecir o teletrasportarse arma unica dron de soporte".
  - Aspecto elegido: delgada, capucha y bufanda azul oscuro con detalles arena; ojo mecánico celeste que deja estela; dron esférico que flota como un halcón de cetrería.
  - Habilidad confirmada: "El tiempo se frena, ve por dónde vienen los ataques y se teletransporta".
  - **(propuesto)** Rápida, poca vida.
- **S6 Armas.** Consigna: "Disparo convencional", "Disparo múltiple", "Láser", "Lanzallamas", "Lanzacohetes"; más potenciadores de velocidad, protección y vidas.
  - Confirmado: el potenciador transforma el arma propia. Láser: la espada lanza un corte de luz y el dron dispara un rayo.
  - Se llevan dos: el arma propia siempre, más una especial. Q cambia entre ellas; otra caja reemplaza solo la especial, y perder una vida la quita.
  - Los disparos cruzan toda la pantalla; solo la espada y el lanzallamas son de corto alcance (L24).
  - Los potenciadores se ven como reliquias dibujadas, sin letras, y al tomarlos aparece su nombre (L24).
- **S7 Mecánicas.** Consigna: correr, saltar y agacharse; disparar en múltiples direcciones; plataformas y obstáculos; colisiones; tres vidas; invulnerabilidad temporal al recibir daño; checkpoints.
- **S8 Interfaz.** Consigna: inicio, selector de personajes, instrucciones y controles, HUD con vidas, arma, puntuación y nivel, pausa, Game Over, victoria, ranking local.
  - Ajustes (L46), desde el inicio y la pausa: sonido, volumen de música y de efectos, pantalla completa y temblor. Se guardan en el navegador.
  - Nitidez (L45): el juego se dibuja a 1920x1080 (`ZOOM`) y el arte al doble de detalle (`ART_DETAIL`). Las posiciones siguen en 640x360.
- **S9 Sonido.** Consigna: música retro, efectos de disparos, explosiones, saltos y daño, música especial para el jefe, silenciar.
- **S10 Animaciones.** Consigna, por personaje: movimiento, salto, disparo, daño y muerte.
- **S11 Assets.** Codex CLI genera los gráficos; el código lo hace el agente de Pi. Sin recursos copiados de otros juegos.
- **S12 Stack (propuesto).** Phaser + TypeScript + Vite, publicado como sitio estático.
- **S13 Enemigos del piloto (decisión del agente, ajustable).** Mejorados con tecnología (S2). Cada uno tiene una técnica que Sunrev puede copiar.
  - `squire` Escudero: terrestre. Patrulla, gira en bordes y paredes, y embiste al ver al jugador en su misma altura. Técnica: embestida.
  - `crossbow` Ballestero: a distancia. Quieto; apunta, avisa 400 ms y dispara un virote en línea recta. Técnica: ráfaga de 3 virotes.
  - `raven` Cuervo mecánico: volador. Planea en su altura y se lanza en picada hacia el jugador, luego vuelve a subir. Técnica: lluvia de 3 plumas en picada.
  - `bomber` Bombardero: a distancia. Lanza bombas en arco que explotan al tocar suelo o jugador. Técnica: bomba en arco.
  - Movimiento (L22): el escudero persigue y salta pozos y paredes; el ballestero y el bombardero retroceden si te acercás y avanzan si te alejás; el cuervo te sigue y ataca alternando de lado.
  - Emboscadas (L22): en puntos del mapa entran escuderos y cuervos por la espalda, o cae un escudero desde arriba, con un aviso previo en pantalla.
  - Tocar un enemigo vivo o su proyectil hace 1 de daño al jugador, con las reglas de invulnerabilidad y escudo ya existentes.
- **S14 Habilidades (L o C), con recarga visible en el HUD.**
  - Sunrev: guarda la técnica del último enemigo que derrotó. Toque corto: la usa una vez como sombra. Mantener 350 ms: invoca una sombra de ese enemigo durante 6 s, que pelea a su favor. Sin técnica guardada no hace nada ni gasta recarga. La sombra nunca daña al jugador. Acompaña al jugador, mira hacia donde él mira y solo se aparta para atacar a un enemigo cercano (L24).
  - Magda: granada que daña a todos los enemigos visibles en cámara, borra los proyectiles enemigos visibles y le devuelve 1 de salud sin pasar el máximo.
  - Sibila: durante 2,5 s enemigos y proyectiles enemigos van al 25 % de velocidad y se dibuja la trayectoria de cada ataque; al activarla se teletransporta 120 px hacia donde apunta, sin terminar dentro de una pared ni fuera del mapa.
- **S15 Atributos.** Salud: Sunrev 3, Magda 5, Sibila 2. Velocidad: Sunrev 220, Magda 188, Sibila 252 (subida cerca de un 12 % por L38, sobre la de L15). Con Shift caminan al 45 %.
- **S16 Jefe, el Guardián del Portón (decisión del agente, ajustable).** Al entrar en su sala la cámara se fija y se cierra la salida. 200 de salud, con barra en pantalla.
  - Martillazo: avisa y lanza una onda por el suelo que se esquiva saltando.
  - Derrumbe: avisa y caen piedras; una cae siempre donde está el jugador.
  - Salto aplastante: cruza la sala por el aire y al caer lanza ondas a los dos lados; se esquiva corriendo por debajo. Solo desde la mitad de su salud, cuando además todo es más rápido.
  - Punto débil: después de cada ataque queda agotado con el núcleo abierto y recibe el doble de daño; con el núcleo cerrado recibe la mitad.
  - Al derrotarlo se gana el nivel. Al perder una vida, el jefe conserva su salud.
- **S17 Mapa del nivel 1.** Desierto de entrada, patio en ruinas, muralla con pozos y sala del jefe. Cada enemigo aparece primero solo y después combinado. Las cuatro cajas de arma y los tres potenciadores aparecen al menos una vez, con cuatro puntos de control contando el inicio; el último, antes del jefe. Son 15 pantallas (eran 11; L47).
- **S18 Némesis.** Usuario: "hacer nemesis para cada uno de nuestros personajes". Eligió: aparece a mitad del nivel, en un duelo antes del último checkpoint (era el segundo; al alargar el nivel hay uno más, L47); suelta varias tarjetas y el Guardián sigue siendo el jefe final. Cada personaje enfrenta a la suya. Los diseños se muestran al usuario antes de animarlos.
  - Cenit contra Sunrev: embiste a ras del suelo y llama rayos de luz. Doctor Férula contra Magda: sierra, frascos que explotan y se cura al lanzarlos. Argos contra Sibila: abanico de flechas y reaparece del otro lado. Tras el ataque especial quedan agotados y reciben el doble.
- **S19 Tarjetas de crecimiento.** Usuario: "que su habilidad especial dure mas tiempo", "cad vez va a ser mas dificil aumentar el timpo una vez que se llegue al max es decir tenemos estadistica por encima de un max". Eligió: se guardan por personaje entre partidas, aunque pierda.
  - Sunrev al máximo: "invocar a un jefe por cierto tiempo". Solo tras vencer al Guardián en esa campaña, y con 20 s de espera después de que se va (L44).
  - Magda al máximo: "le permite absorber vitalidad para recuperarse y el rango de esplosion aumenta".
  - Sibila al máximo: "le permite apuntar a multiples eenemigos".
  - Reglas (decisión del agente, ajustables): una tarjeta cada 4 enemigos, 5 de la némesis y 3 del Guardián. Cuestan 3, 4, 5, 6 y 7 hasta el nivel 5, que es el máximo; después 12 y un 40 % más cada vez. Por nivel, la sombra suma 1 s, el fuego de la granada 0,4 s y 30 px, y el tiempo lento 0,3 s; por encima del máximo suman la mitad de tiempo.
  - La granada alcanza 280 px alrededor de Magda y deja fuego 1 s. Reemplaza el "todos los enemigos visibles" de S14, para que el rango pueda crecer.
- **S20 Dificultad.** Usuario: "conforme aumenta hagamos una opcion para aumentar la dificultad". Eligió: la elige el jugador junto al personaje; los niveles más duros se abren al crecer y dan más tarjetas y más puntos.
  - Peregrino (siempre), Penitente (nivel 2: salud x1,5, ritmo x1,12, puntos x1,5, tarjetas x2) y Eclipse (nivel 5: x2,2, x1,25, x2, x3).

- **S21 Campaña.** Consigna: "Cada nivel debe tener una ambientación diferente y agregar alguna dificultad o mecánica nueva."; "Mínimo 8 tipos de enemigos con comportamientos diferentes."; "Un jefe al final de cada nivel."; "Cada jefe debe tener un patrón de ataque diferente."; "El jefe final debe tener al menos tres fases."; "El juego debe ser completamente funcional y poder terminarse."; "Tres vidas por partida."
  - Al perder las tres vidas (L43): se continúa desde el nivel donde cayó, con tres vidas, sin puntos y con el arma propia. Reiniciar desde la pausa empieza en el nivel 1.
  - Al pasar de nivel se conservan puntos, vidas, arma y tarjetas, y la salud vuelve al máximo.
- **S22 Niveles.** Aprobados por el usuario (L38). Del desierto al trono de la máquina que se cree rey.

  | N | Lugar | Mecánica nueva | Jefe y patrón |
  |---|---|---|---|
  | 1 | El Portón (hecho) | Combate básico | El Guardián: ondas y derrumbe |
  | 2 | Arrabal en ruinas | Enemigos desde ventanas | La Campanera: anillos de sonido |
  | 3 | Catacumbas | Plataformas móviles | El Osario: dos manos que aplastan |
  | 4 | Armería | Trampas y torretas | El Maestro Armero: cambia de arma |
  | 5 | Campo de justas | Jinetes en caballos a vapor | El Justador: cargas con lanza |
  | 6 | Torre helada | Suelo resbaladizo | La Dama de Escarcha: estalactitas y hielo |
  | 7 | Gran Forja | Cintas transportadoras | El Herrero: metal fundido sobre las cintas |
  | 8 | Cripta del alquimista | Enemigos mutantes | La Quimera: se divide en dos |
  | 9 | Observatorio | Gravedad reducida | El Astrónomo: esferas en órbita |
  | 10 | Sala del trono | Combate definitivo | El Rey Máquina: 3 fases |

- **S23 Enemigos nuevos (decisión del agente, ajustable).** Gárgola torreta (fija, gira y dispara; nivel 4), Jinete a vapor (atropella y no frena; nivel 5), Engendro (al morir se parte en dos; nivel 8) y Vigía de ventana (se asoma, tira y se esconde; nivel 2). Con los 4 actuales suman 8.

- **S24 Historia: "Que nadie muera".** Base aprobada por el usuario (L49), corregida en L50: "en la historia el rey maquina fue consumido por un ente y esta sometiendo a la humanidad".
  - Rey Máquina: el Bastión era el último refugio del desierto. Su rey, moribundo, le dio una sola orden a la máquina que cuidaba el castillo: "Que nadie muera". Un ente la consumió y ahora somete a la humanidad a través de ella: convierte a la gente en metal para que obedezca. Reemplaza al "No es malvada, es obediente" de la propuesta: el villano es el ente.
  - El ente. Usuario (L51): "desconociodo dejamos abierto para continuar la historia". No tiene nombre, origen ni aspecto, y ningún texto los explica: se lo llama "el ente".
  - **(propuesto)** La orden fue la puerta por la que entró. En la tercera fase del jefe final el ente mueve el cuerpo del Rey, sin mostrarse.
  - Sunrev: fue caballero del Bastión y escapó a mitad de su conversión. La máscara tapa lo que ya es metal; sus sombras son lo que quedó de los caídos. Cenit era su compañero de armas y aceptó la conversión.
  - Magda: curaba en el refugio y firmó los primeros traslados creyendo que salvaba gente. Doctor Férula, su maestro, diseñó la conversión.
  - Sibila: su ojo es una pieza del Bastión. Le muestra lo que va a pasar y siempre ve el mismo trono. Argos, vigía del castillo, lleva el ojo gemelo.
  - Jefes: eran la gente del refugio y cada uno sigue haciendo su oficio. La Campanera llama a un refugio que ya no existe; el Osario son los muertos del refugio, que el ente tampoco dejó descansar; el Herrero forja los cuerpos nuevos; la Quimera son dos pacientes en un solo cuerpo.
  - Final abierto (L51): se vence al Rey, pero no se sabe qué fue del ente. El Rey queda libre un momento y pregunta "¿Murió alguien?". Un final por personaje: Sunrev se saca la máscara, Magda se queda a cuidar a los que despiertan, Sibila deja de ver el futuro.
  - Se cuenta con textos breves: dos o tres líneas antes de cada nivel y al final, con el arte que ya existe.
- **S25 Fondos.** Eligió "Una imagen por nivel" para los niveles 2 a 10: 9 imágenes, y el suelo actual recoloreado.

- **S26 Temas y jefe genérico (decisión del agente, ajustable).**
  - Tema: cada `Stage` dice su fondo y el color que tiñe el suelo. El nivel 1, el inicio y la selección se ven igual que hoy. Los demás usan una sola imagen de `assets-src/backgrounds/`, que se repite y se mueve más lento que el suelo. Los huecos del suelo siguen abriéndose a la oscuridad.
  - Nombres de fondo, niveles 2 a 10: `suburb`, `catacombs`, `armory`, `joust`, `tower`, `forge`, `crypt`, `observatory`, `throne`.
  - Jefe: cada `Stage` dice su jefe. El Guardián no cambia: Sunrev usa sus poses. Los otros nueve comparten reglas y dibujo, y cada uno se describe con datos: nombre, salud, tamaño, velocidad, distancia que busca y fases. Una fase empieza por debajo de cierta parte de la salud y trae su ritmo y su lista de ataques.
  - Reglas comunes: avisa antes de cada ataque; tras el especial queda agotado y recibe el doble; al perder una vida conserva su salud; se puede esquivar siempre.
  - La Campanera: 200 de salud. Golpe: badajo contra el suelo y una onda baja que se esquiva saltando. Especial: tañido, anillos de sonido que se abren desde la campana y se cruzan por los espacios entre ellos. Por debajo de la mitad: más rápida y con dos tañidos seguidos.
- **S27 Nivel 2, Arrabal en ruinas (decisión del agente, ajustable).**
  - Unas 12 pantallas entre las casas del arrabal, con al menos dos puntos de control además del inicio; el último, antes de La Campanera. Sin némesis: cada personaje la enfrenta una sola vez, en el nivel 1. Un poco más difícil que el nivel 1.
  - Vigía de ventana (S23): está siempre en su ventana. Escondido no se lo puede dañar. Se asoma cuando el jugador está cerca, avisa, tira un hacha en arco hacia donde estaba y se vuelve a esconder. Aparece primero solo y después combinado, a distintas alturas.
  - Técnica que copia Sunrev: un hacha en arco hacia adelante. Invocado, acompaña a Sunrev como los demás.
- **S28 Cómo se cuenta la historia (decisión del agente, ajustable).**
  - Los textos de `src/core/story.ts`. Antes de cada nivel aparece una pantalla con el número y el nombre del nivel y sus líneas, sobre el fondo de ese nivel. El último jefe vencido lleva al final del personaje y después al resultado.
  - Las líneas aparecen de a una. Una tecla o un clic las muestra todas; otra, sigue. Escape la saltea. Una tecla mantenida desde el combate no la saltea.
  - No se repite al continuar después de perder ni al reiniciar.

- **S29 Jefes 3 a 10 (decisión del agente, ajustable).** Todos usan el motor de S26: avisan, tienen un especial que los deja agotados y siempre se pueden esquivar. Cada uno se enfrenta de una manera distinta.
  - El Osario (3): aplasta con una mano donde está el jugador, marcada antes por su sombra en el suelo; especial: las dos manos caen a los lados y se cierran hacia el centro, y se saltan.
  - El Maestro Armero (4): cambia de arma en cada turno: hachazo con onda, cañón de balas en arco y abanico de virotes. Agotado solo tras el cañón.
  - El Justador (5): carga con la lanza de punta a punta de la sala; se lo salta. Especial: dos cargas seguidas y queda agotado contra la pared.
  - La Dama de Escarcha (6): alabarda con onda; especial: estalactitas que caen del techo, avisadas por una marca, con espacio entre ellas.
  - El Herrero (7): martillazo con ondas a los dos lados; especial: vuelca metal que deja charcos ardientes un rato en el suelo, con lugares libres entre ellos.
  - La Quimera (8): salta sobre el jugador y embiste; por debajo de la mitad se divide en dos cuerpos más chicos, león y cabra, que atacan por turnos y comparten la barra de salud.
  - El Astrónomo (9): esferas que giran a su alrededor y se abren; especial: las lanza de a una hacia el jugador.
  - El Rey Máquina (10): tres fases. Primera, cetro con onda y virotes. Segunda, abre el horno: abanicos de fuego y rayos que caen. Tercera, el ente mueve su cuerpo: más rápido, mezcla todo, y solo recibe daño normal con el horno abierto; el resto del tiempo, la mitad.
- **S30 Niveles 3 a 10 (decisión del agente, ajustable).** De 10 a 12 pantallas cada uno, cada vez un poco más difíciles, sin némesis, con su fondo (S26), su color de suelo, su mecánica (S22) y su jefe (S29). La mecánica aparece primero sola y sin peligro, y después combinada. Todos tienen al menos dos puntos de control, el último antes del jefe.
  - 3 Catacumbas: plataformas que se mueven y llevan al jugador. 4 Armería: Gárgola torreta y cuchillas que salen del suelo a intervalos. 5 Campo de justas: Jinete a vapor. 6 Torre helada: hielo, donde cuesta frenar. 7 Gran Forja: cintas que arrastran. 8 Cripta: Engendro, que al morir se parte en dos más chicos. 9 Observatorio: gravedad reducida, saltos más altos y lentos. 10 Sala del trono: corto, con todos los enemigos, y el Rey.
  - Música: al menos dos canciones nuevas para los niveles y una para el Rey.

- **S31 Celular.** Usuario (L60): "dale genera la version para celular dime que stack utilizarias el mismo?".
  - Mismo stack y misma dirección (decisión del agente, ajustable): al detectar un teléfono aparecen los controles, y se puede instalar. No funciona sin conexión.
  - `src/systems/Touch.ts` aprieta las mismas teclas que ya escucha el juego: ninguna regla cambia. Stick de ocho direcciones y cinco botones con íconos (`src/core/icons.ts`); el de la habilidad cambia con el personaje (L63). No hay botón para caminar.
  - Se juega acostado; al ponerlo vertical o cambiar de aplicación, el juego se pausa. El lienzo es de 1280x720 en lugar de 1920x1080.

- **S32 Más cuadros al correr.** Usuario (L64): "utiliza codex para mejorar la animacion"; "recuerda usas astra para las animaciones". Seis dibujos intermedios por personaje, para pasar de 6 a 12. Solo entran si mejoran a los actuales.
- **S33 Joystick.** Consigna: "Compatibilidad con joystick". Todo el juego, menús incluidos. Se combina con el teclado y el tacto.
- **S34 Código Konami.** Consigna: "Código Konami con alguna sorpresa original". Con teclado, joystick o tacto.
- **S35 Logros.** Consigna: "Sistema de logros". Se guardan en el navegador y avisan al conseguirse.
- **S36 Secretos y escenarios destructibles.** Consigna: "Escenarios destructibles"; "Secretos y niveles ocultos". Paredes que se rompen a golpes y esconden premios. Romperlas nunca es obligatorio para terminar un nivel.
- **S37 Cooperativo.** Consigna: "Multijugador cooperativo local". Usuario (L64): "saca modo coperativo", y eligió "Hacerlo"; S4: "soporte de vitalidad a aliados". Dos jugadores en la misma computadora; la granada de Magda cura a los dos. Con un jugador nada cambia.

## Tasks

- [x] T1 Lámina de concepto de los 3 personajes, aprobada por el usuario (S3-S5, S11) | inline + Codex | commit: 477bb01
- [x] T2 Base del proyecto y script que limpia y recorta los assets (S11, S12) | inline | commit: e5eda45, ce05733
- [x] T3 Movimiento, colisiones, vidas, invulnerabilidad y checkpoints (S7) | inline | commit: ce05733
- [x] T4 Armas y potenciadores (S6) | inline | commit: 5568a6c
- [x] T5a Enemigos, atributos y habilidades (S3-S5, S13-S15) | inline | commit: 2498895
- [x] T5b Animaciones de los personajes en el juego (S3-S5, S10) | inline + Codex | commit: 87a0ec1, 5675b2b
- [x] T6 Nivel del castillo, arte de enemigos y jefe (S1, S2) | inline + Codex | commit: 31e9074, 18ee29a, 5f2d815, 6937818, 714fe3d, f1daf6e
- [x] T7 Pantallas, HUD y ranking local (S8) | inline | commit: 80ca979, 5ea7cbc
- [x] T8 Música y efectos (S9) | inline | commit: a228378, 4525b8b
- [x] T10 Tarjetas de crecimiento y habilidades al máximo (S19) | inline | commit: cc5795a
- [x] T11 Dificultad elegible (S20) | inline | commit: cc5795a
- [x] T12 Némesis de los tres personajes (S18) | inline + Codex | commit: 4525b8b
- [x] T9 Partida completa en navegador, de inicio a victoria y a Game Over (S1-S10) | inline | commit: 4525b8b
- [x] T13 Niveles como datos: mapa, canción y estado que pasa de un nivel al otro (S1, S21) | inline | commit: 19ac5b2
- [x] T14 Láminas de los 4 enemigos y 9 jefes, aprobadas por el usuario (S11, S22, S23) | inline + Codex | commit: d6ae0c7, ae2d609
- [x] T21 Rehacer las hojas de los personajes con `gpt-6.3-astra`, solo si la muestra mejora a las actuales (S10, S11, L40) | inline + Codex | commit: 9467d72
- [x] T23 Nitidez: lienzo de 1920x1080, letras y arte con más detalle (L45) | inline | commit: e1ecce5
- [x] T24 Pantalla de ajustes: volumen de música y de efectos, pantalla completa y temblor (L46) | inline | commit: e1ecce5
- [x] T25 Invocar al Guardián solo tras vencerlo, con 20 s más de espera (L44) | inline | commit: e1ecce5
- [x] T26 Fondo, suelo y jefe propios por nivel: temas y jefe genérico, con La Campanera (S21, S22, S25, S26) | inline + Codex | commit: ae620eb, 643eeb1
- [x] T27 Historia: textos antes de cada nivel y un final por personaje (S24, S28, L47, L49) | inline | commit: 5cd76a8
- [x] T15 Mecánicas y enemigos nuevos (S21-S23) | commit: ce950a4, 4b35bfb
- [x] T28 Vigía de ventana y nivel 2 (S22, S23, S27) | commit: b5ce871
- [x] T29 Jefes 3 a 10 en el motor (S29) | commit: 9142251
- [x] T16 Niveles 3 y 4 con jefe (S22, S30) | commit: f292481, 082e3c5
- [x] T17 Niveles 5 a 7 con jefe (S22, S30) | commit: f292481, 082e3c5
- [x] T18 Niveles 8 a 10 con jefe, y Rey Máquina de 3 fases (S22, S30) | commit: f292481, 082e3c5
- [x] T19 Campaña completa en navegador, de inicio a victoria (S21) | commit: 97869bf
- [x] T20 README con los datos de entrega, sin publicar (S1) | commit: f6fb9e3
- [x] T30 Versión para celular: controles táctiles, menús con el dedo e instalación (S31) | inline | commit: d4ab8f8
- [x] T31 Íconos en los botones táctiles, y movimiento parejo en pantallas de 90 y 120 Hz (S10, S31) | inline | commit: 2d68b96
- [x] T32 Corrida de 12 cuadros (S32) | inline + Codex | commit: 4bf512e
- [x] T33 Joystick (S33) | inline | commit: 611181e
- [x] T34 Código Konami (S34) | inline | commit: 0faa7e4
- [x] T35 Logros (S35) | inline | commit: 0faa7e4
- [x] T36 Paredes que se rompen y secretos (S36) | inline | commit: 0faa7e4, 89572d2
- [x] T37 Cooperativo de dos jugadores (S37) | inline | commit: 09fef00
- [x] T38 Errores de los videos del bot: dibujos cortados, texto sobre la barra del jefe, pantalla verde y jefe en blanco (S6, S8) | inline | commit: 13b68a5
- [ ] T39 Tráiler de un minuto y capturas en el README (L68) | inline | commit: pendiente

## Log

- **L1 (2026-12-21, usuario)** "dale el nombre vamos a planearlo asi como el de los presonajes no soy tan bueno con lo nombres ocupare tu soporte para eso, personaje 1 habilidad copiar una habilidad del enemigo por un cierto tiempo armamento y demas pero en lugar de mostrar al otro personaje sera una sombra de el, 2 habilidad convocar a un enemigo derrotado por cierto tiempo genero hombre para evitar kilombo de este personaje lo enmascarmos y lo vestimos de negro, arma unica una espada, 2 mujer habilidad expecial lanzar una explosion o granada que barra con los enemigos, soporte de vitalidad a aliados arma unica estilo amatrelladora, 3 personaje mujer habilidad unica predecir o teletrasportarse arma unica dron de soporte para la apariencia y nombre dame opciones locura peleamos contra enemigos mejorados tecnologicamente en un escenario desiertico un castillo en medio de la nada con distintos ecenario medievales"
- **L2 (2026-12-21, usuario)** Eligió: juego "Bastión Cero"; personaje 1 "Sunrev", aspecto "Eclipse"; personaje 2 "Magda Trueno"; personaje 3 "Sibila".
- **L3 (2026-12-21)** Codex genera imágenes desde `codex exec`: robot de prueba con 4 cuadros, unos 3 min y 64k tokens. El fondo #FF00FF deja borde magenta con un recorte simple; T2 lo corrige.
- **L4 (2026-12-21)** Lámina `assets-src/concepts/cast-v1.png` generada (~1,5 min, 27k tokens); espera aprobación del usuario. T2 parcial: `pnpm sprites` limpia el magenta, alinea al piso y reduce; 5 pruebas pasan. Falta la base de Phaser.
- **L5 (2026-12-21, usuario)** Sobre la v1: "ok para la enfermera vamos a hacerlo mas delgada". Se toma el "ok" como sí a los dos cambios sugeridos (Sibila azul oscuro, espada recta para Sunrev). Sibila: "Las dos juntas". Armas: "El potenciador transforma tu arma".
- **L6 (2026-12-21)** T2 y T3 en ce05733: 19 pruebas unitarias, build y `pnpm smoke` (14 comprobaciones con teclado real en Chromium) pasan. Todavía con bloques provisorios. Lámina `cast-v2.png` con los cambios pedidos; espera aprobación. Magda, Sunrev y Sibila aún comparten atributos (T5).
- **L7 (2026-12-21, usuario)** Sobre la v2: "ok mas joven a la enfermera". Sunrev y Sibila quedan como en la v2.
- **L8 (2026-12-21)** T4 en 5568a6c: 27 pruebas unitarias, build y `pnpm smoke` (34 comprobaciones) pasan. Las 5 armas dañan con los 3 personajes. El arma se conserva hasta perder una vida. Lámina `cast-v3.png` con Magda más joven; espera aprobación para generar animaciones.
- **L9 (2026-12-21, usuario)** "el fondo y la ambienta un poco darksoul el escenario".
- **L10 (2026-12-21, usuario)** "mas joven todo los personasjes no pasan de 30 años". Se genera `cast-v4.png`.
- **L11 (2026-12-21, usuario)** Sobre el salto y la velocidad del prototipo: "dale no se sintio mal". Se mantienen los valores actuales.
- **L12 (2026-12-21, usuario)** Sobre `cast-v4.png` y el sol con dientes de engranaje: "dale me gusta sigue". Personajes aprobados. Las animaciones empiezan por Sunrev.
- **L13 (2026-12-21)** T5a en 2498895, inline: el subagente no pudo escribir porque la sesión es anterior al repo propio. 44 pruebas unitarias, build y `pnpm smoke` (62 comprobaciones, unos 135 s) pasan.
- **L14 (2026-12-21, usuario)** "sabes que nos falto de los personajes los movimientos el salto con giro la caminata etc los bocetos pues". Se generan caminata, corrida, salto con giro, ataque, daño y muerte de los tres con `assets-src/heroes.sh`.
- **L15 (2026-12-21, usuario)** "ok siento que el movimietno se siete algo lento un poco solamente". Reemplaza a L11 en la velocidad.
- **L16 (2026-12-21)** T5b en 5675b2b: 19 hojas en el juego, 52 pruebas unitarias, build y `pnpm smoke` (78 comprobaciones) pasan. Faltan arte de escenario y enemigos (T6).
- **L17 (2026-12-21, usuario)** "en las cajas de habilideades hay formas de cambir entre diparor o cuando escoges uno se elimina el otro?". Eligió "Llevar 2 y cambiar con una tecla". Sobre la nueva velocidad: "dale quedo bien".
- **L18 (2026-12-21)** Fondo con cuatro capas, suelo de piedra, pinchos y brasero de checkpoint en el juego (`pnpm level:build`). 58 pruebas unitarias, build y `pnpm smoke` (81 comprobaciones) pasan. `enemies-v1.png` y `boss-v1.png` esperan aprobación antes de animarse.
- **L19 (2026-12-21, usuario)** Sobre `boss-v1.png`: "al jefe no le flta una pierna o asi es?". Es un error del dibujo; se genera `boss-v2.png` con las dos piernas.
- **L20 (2026-12-21, usuario)** Sobre los cuatro enemigos de `enemies-v1.png`: "dale me gusta". Aprobados. El jefe espera la v2.
- **L21 (2026-12-21)** Mapa del castillo, pelea con el jefe y enemigos animados. 73 pruebas unitarias, build, `pnpm smoke` (81) y `pnpm smoke:castle` (10, recorre el nivel completo) pasan. El jefe usa un bloque provisorio: `boss-v2.png`, con las dos piernas, espera el visto bueno del usuario para animarse.
- **L22 (2026-12-21, usuario)** "dale aprueba el jefe, una cosa los enemigos solo vienen de frenete los hacen movimientos restringidos, la habilidad de sunrev se activa con C? la de las copias me refiero". Jefe v2 aprobado; se amplía el movimiento de los enemigos.
- **L23 (2026-12-21)** Jefe y caminatas animados. 85 pruebas unitarias, build, `pnpm smoke` (81) y `pnpm smoke:castle` (11) pasan.
- **L24 (2026-12-21, usuario)** "dos cosas a mejorar uno los diapros se cortan, dos para obtener habilidades se ven raro las cajas con letras desentonan, y por ultimo por lo menos con sunrev la sombra se va para otro lado no acompañá el movimieno del jugador a que me refiero se mueve en direccion contraria".
- **L25 (2026-12-21)** Hecho lo de L24: disparos de pantalla completa con dibujo propio, reliquias en lugar de letras, explosiones y sombra que acompaña al jugador. 90 pruebas unitarias, build, `pnpm smoke` (83) y `pnpm smoke:castle` (11) pasan.
- **L26 (2026-12-21, usuario)** "en la proxima iteracion paras y preparas relevo". Relevo en `odd/HANDOFF.md`.
- **L27 (2026-12-21, usuario)** "unos ajustes a realizar, 1 vamos a hacer nemesis para cada uno de nuestros personajes, y darles tarjetas de crecimiento, para que van a servir para que su habilidad especial dure mas tiempo, la habilidad especial de sunrev una vez que este maxeado para invocar sobra es invocar a un jefe por cierto tiempo cad vez va a ser mas dificil aumentar el timpo una vez que se llegue al max es decir tenemos estadistica por encima de un max, para la curandera su max le permite absorber vitalidad para recuperarse y el rango de esplosion aumenta, y para el personaje que puede ver movimientos adelante su max le permite apuntar a multiples eenemigos, conforme aumenta hagamos una opcion para aumentar la dificultad"
- **L28 (2026-12-21, usuario)** Eligió: tarjetas guardadas por personaje; némesis a mitad del nivel; dificultad elegida por el jugador.
- **L29 (2026-12-21)** T7: 108 pruebas unitarias, `pnpm smoke:screens` (27), `pnpm smoke` (83) y `pnpm smoke:castle` (11) pasan. Lámina `nemesis-v1.png` (Cenit, Doctor Férula y Argos) espera el visto bueno del usuario.
- **L30 (2026-12-21, usuario)** Sobre `nemesis-v1.png`: "Sí, las tres así". Aprobadas.
- **L31 (2026-12-21)** T10 y T11: 127 pruebas unitarias, `smoke:growth` (12), `smoke:screens` (27), `smoke:castle` (11) y `smoke` (83) pasan.
- **L32 (2026-12-21)** T8, T12 y T9: build, 148 pruebas unitarias, `smoke:nemesis` (36), `smoke:growth` (12), `smoke:screens` (27), `smoke:castle` (12) y `smoke` (83) pasan. En el recorrido automático los golpes se ignoran y la némesis cae de un golpe: prueba el camino, no la dificultad.
- **L33 (2026-12-21)** Revisión externa de crecimiento y de némesis: aprobadas. Encontró que un clic en el menú podía ejecutar otra opción (corregido en 5ae7d0f) y ocho observaciones menores, corregidas también; la más seria, que morir a la vez que el Guardián dejaba la partida sin victoria.
- **L34 (2026-12-21, usuario)** "en base a los requerimientos iniciales que nos falta?". Respuesta en `odd/HANDOFF.md`.
- **L35 (2026-12-21, usuario)** "reuok en la procima iteracion prepara relevo".
- **L36 (2026-12-21)** Arreglos de la revisión en a67c138, aprobados: 150 pruebas unitarias y 177 comprobaciones en navegador pasan. Relevo listo.
- **L37 (2026-12-21, usuario)** Eligió: entrega "En 3 días o menos"; alcance "Los 10 niveles"; publicar "Todavía no". Reabre S1.
- **L38 (2026-12-21, usuario)** Sobre la campaña de S22: "Sí, así". Láminas de enemigos y jefes: "Sí, generalas". Además: "ok continuemos para el primer nivel esta bien siento el juego en un punto algo lento vamos a aumentar un poco la velocidad del personaje, para los escenarios". La frase termina ahí.
- **L39 (2026-12-21, usuario)** "usa astra 6.3 y regenera todo". `assets-src/generate.sh` usa `gpt-6.3-astra`; se vuelven a pedir las 4 láminas de T14.
- **L40 (2026-12-21, usuario)** "si los personajes mejoran con ese modelo tambien regeneralos". Se pide una muestra, la corrida de los tres, para comparar antes de rehacer las hojas aprobadas.
- **L41 (2026-12-21, usuario)** Láminas `enemies-v2.png`, `bosses-v1.png`, `bosses-v2.png` y `bosses-v3.png`: "Los cuatro así" y "Los tres así" en las tres. Los 13 diseños quedan aprobados.
- **L42 (2026-12-21)** La muestra mejora: las piernas alternan al correr y el diseño se mantiene. Se rehacen las 19 hojas de los personajes (T21).
- **L43 (2026-12-21, usuario)** Al perder las tres vidas: "dale continuar desde el nivel donde caiste".
- **L44 (2026-12-21, usuario)** Sobre invocar al Guardián desde el inicio: eligió "Vencerlo primero y recarga larga (recomendado)": en cada campaña se habilita al derrotar al Guardián del nivel 1 y hay que esperar 20 s más para repetir.
- **L45 (2026-12-21, usuario)** "que se vea borroso es parte del arte no me termina de convencer eso". Causa: lienzo de 640x360 estirado a la pantalla.
- **L46 (2026-12-21, usuario)** "sabes que nos falta un apartado de ajustes".
- **L47 (2026-12-21, usuario)** "dale me gusto, en la proxima iteracion preparas relevo para continuar desde una nueva session no cortes el trabajp termina lo que estas haciendo y al inico de la iteracion vemos los detalles de la historia en la proxima session una cosa si se puede hagamos el nivel un poco mas extenso".
- **L48 (2026-12-21)** Hojas de los 9 jefes y 4 enemigos nuevos generadas y revisadas (`assets-src/campaign.sh`, commit ae2d609). Todavía no están en el juego.
- **L49 (2026-12-21, usuario)** "retoma el relevo de la session anterior". Sobre la historia propuesta eligió: "Sí, así"; "Un final por personaje"; "Textos breves"; fondos: "Una imagen por nivel".
- **L50 (2026-12-21, usuario)** "en la historia el rey maquina fue consumido por un ente y esta sometiendo a la humanidad". Cambia el Rey Máquina de S24.
- **L51 (2026-12-21, usuario)** Sobre el nombre y el aspecto del ente: "desconociodo dejamos abierto para continuar la historia".
- **L52 (2026-12-21)** Lo pendiente de la sesión anterior, guardado: nivel 1 de 15 pantallas (4042d2e) y T23 a T25 (e1ecce5). Antes de los textos de la historia pasaban 159 pruebas unitarias; build y las siete pruebas de navegador también pasan. Los textos de S24 están en `src/core/story.ts` y todavía no se ven en el juego.
- **L53 (2026-12-21)** T26 en 643eeb1: 179 pruebas unitarias, build y `smoke:campaign` (22), `castle` (12), `nemesis` (42) y `screens` (28) pasan. Los nueve fondos, en ae620eb.
- **L54 (2026-12-21)** Revisión externa de ae2d609..ba70b92 aprobada, con una corrección: la pantalla completa ahora se recuerda (ba70b92). También se corrigió el final de Magda, que decidía el destino del ente. Quedan pendientes: una prueba corta con el lienzo a tamaño real (`ZOOM` 3) y una comprobación del temblor que no dependa de la velocidad de la máquina.
- **L55 (2026-12-21, 23:52, usuario)** "dale termina todo el juego y toma e tiempo aprox que tardas". Desde esta hora se cuenta el tiempo.
- **L56 (2026-12-21, usuario)** "solo cuida el pico de ram por el server de wsl". Las pruebas pesadas corren de a una, con `flock`.
- **L57 (2026-12-22)** T27 y T28 unidas: 215 pruebas unitarias; `smoke:screens` (29), `smoke:story` (42) y `smoke:suburb` (19) pasan juntas.
- **L58 (2026-12-22, 02:38)** Juego completo. El pedido L55 llegó a las 23:52; la campaña se ganó entera por primera vez a las 02:12 (2 h 20 min) y la pasada final terminó cerca de las 02:38. 658 pruebas unitarias y 662 comprobaciones de navegador en 20 pruebas pasan: campaña completa con los tres personajes y recorrido de los niveles 2 a 10 con teclas reales. No está probado: la dificultad con una persona jugando ni cómo suena la música nueva.
- **L59 (2026-12-22, 08:20, usuario)** "dale prepara relevo". Relevo en `odd/HANDOFF.md`.
- **L60 (2026-12-22, usuario)** "dale genera la version para celular dime que stack utilizarias el mismo?".
- **L61 (2026-12-22)** T30: 663 pruebas unitarias, build, `smoke:touch` (38) y nueve pruebas de escritorio (287 comprobaciones) pasan. Probado solo en un teléfono emulado: faltan un Android y un iPhone reales, sobre todo fluidez, sonido y pantalla completa.
- **L62 (2026-12-22, usuario)** "dale publicalo". Cuenta `noxsystems`, antes `JEALVH`: "son la misma yo cambie el nombre".
- **L63 (2026-12-22, usuario)** "ok ya lo probe en celular puntos a mejorar los botones con el texto se ven raros podemos agregar iconos en lugar de texto? 2 la caminata de los personajes no se ve fluida se ve como si cortaras el frame 3 no falta algo de lo que solicito para el juegbo". Causas del punto 2: la física avanzaba a 60 pasos por segundo en una pantalla de 90, así que un cuadro de cada tres quedaba quieto; y las hojas de caminar y correr no centraban la cabeza y bajaban el cuerpo en los cuadros en el aire.
- **L64 (2026-12-22, usuario)** "dale saca modo coperativo utiliza codex para mejorar la animacion y lo de los puntos exta sin hacer como que si estan en loa version para celular?". Sobre el cooperativo eligió "Hacerlo"; de los extras eligió Joystick, Código Konami, Logros, y Secretos y escenarios destructibles. Además: "recuerda usas astra para las animaciones".
- **L65 (2026-12-22, usuario)** "dale de un sprint hasta terminar"; "cuida la ram"; "mide tiempo". Las 26 pruebas pasan: 21 a la primera y 5 después de adaptarlas, porque leían partes internas que cambiaron al separar `Player` de `PlayScene`.
- **L66 (2026-12-22, usuario)** "ok en las grabaciones de recorte estan unos videos del juego pasado por genle-desktop de un bot revisalos yo vi alguno bugs". Pegó el informe de esa sesión: explosiones cortadas y "Q AMETRALLADORA" sobre la barra del jefe. De los videos salieron dos más: la granada pintaba la pantalla de verde sólido y el fuego continuo dejaba al jefe en blanco. Al probarlos apareció otro: pegado a una pared, el láser no rompía la piedra. Sin cambiar, para que lo juegue una persona: el Rey Máquina cae en menos de 97 s con láser, y el arranque del nivel 3 parece duro.
- **L67 (2026-12-22, usuario)** "ok para el tiempo considera que se prolongo debido al cuidado de recursos estima cuanto debio de haber durado sin esta restriccion y vamos a publicarlo". Tiempo real: unas 7 h 30 min el 21 y la madrugada del 22, y unas 3 h el 22. Las cuatro tandas de pruebas medidas del 22 llevaron 57 min de a una; todas juntas habrían llevado unos 18, lo de la más larga de cada una. De la noche no hay medición: se suponen entre 30 y 60 min más. Ahorro estimado: cerca de 1 h 30 min.
- **L68 (2026-12-22, usuario)** "dale armalo", sobre un tráiler y capturas en el README. `tools/build-trailer.ts` lo graba cuadro por cuadro con el sonido del juego. Nadie recibe daño durante la grabación: muestra el juego, no la dificultad.
