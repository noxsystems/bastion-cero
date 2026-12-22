# Bastión Cero: piloto

Run & gun 2D original, pixel art 16 bits, jugable en navegador, para la Gentleman Game Jam.
Piloto: 1 nivel completo con jefe. Consignas completas: `/mnt/c/Users/Jesus/Downloads/contra.txt`.
Estado: piloto completo; falta que lo juegue una persona y publicarlo. Lo marcado **(propuesto)** todavía no lo confirmó el usuario.

## Specs

- **S1 Alcance.** 1 nivel completo y pulido, con jefe, 3 personajes, 5 armas, HUD y sonido. No los 10 niveles.
- **S2 Universo.** Usuario: "peleamos contra enemigos mejorados tecnologicamente en un escenario desiertico un castillo en medio de la nada con distintos ecenario medievales". Tono post-apocalíptico retro serio.
  - Ambiente. Usuario: "el fondo y la ambienta un poco darksoul el escenario". Gótico, ruinoso y melancólico, sin copiar lugares ni diseños de Dark Souls. Los fondos quedan más claros y brumosos que los personajes, para que Sunrev se lea.
  - **(propuesto)** Una máquina que se cree rey convierte gente en caballeros mecánicos; los tres entran a apagarla.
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
- **S15 Atributos.** Salud: Sunrev 3, Magda 5, Sibila 2. Velocidad: Sunrev 195, Magda 167, Sibila 225 (subida cerca de un 15 % por L15). Con Shift caminan al 45 %.
- **S16 Jefe, el Guardián del Portón (decisión del agente, ajustable).** Al entrar en su sala la cámara se fija y se cierra la salida. 200 de salud, con barra en pantalla.
  - Martillazo: avisa y lanza una onda por el suelo que se esquiva saltando.
  - Derrumbe: avisa y caen piedras; una cae siempre donde está el jugador.
  - Salto aplastante: cruza la sala por el aire y al caer lanza ondas a los dos lados; se esquiva corriendo por debajo. Solo desde la mitad de su salud, cuando además todo es más rápido.
  - Punto débil: después de cada ataque queda agotado con el núcleo abierto y recibe el doble de daño; con el núcleo cerrado recibe la mitad.
  - Al derrotarlo se gana el nivel. Al perder una vida, el jefe conserva su salud.
- **S17 Mapa del nivel 1.** Desierto de entrada, patio en ruinas, muralla con pozos y sala del jefe. Cada enemigo aparece primero solo y después combinado. Las cuatro cajas de arma y los tres potenciadores aparecen al menos una vez, con dos checkpoints; el segundo, antes del jefe.
- **S18 Némesis.** Usuario: "hacer nemesis para cada uno de nuestros personajes". Eligió: aparece a mitad del nivel, en un duelo antes del segundo checkpoint; suelta varias tarjetas y el Guardián sigue siendo el jefe final. Cada personaje enfrenta a la suya. Los diseños se muestran al usuario antes de animarlos.
  - Cenit contra Sunrev: embiste a ras del suelo y llama rayos de luz. Doctor Férula contra Magda: sierra, frascos que explotan y se cura al lanzarlos. Argos contra Sibila: abanico de flechas y reaparece del otro lado. Tras el ataque especial quedan agotados y reciben el doble.
- **S19 Tarjetas de crecimiento.** Usuario: "que su habilidad especial dure mas tiempo", "cad vez va a ser mas dificil aumentar el timpo una vez que se llegue al max es decir tenemos estadistica por encima de un max". Eligió: se guardan por personaje entre partidas, aunque pierda.
  - Sunrev al máximo: "invocar a un jefe por cierto tiempo".
  - Magda al máximo: "le permite absorber vitalidad para recuperarse y el rango de esplosion aumenta".
  - Sibila al máximo: "le permite apuntar a multiples eenemigos".
  - Reglas (decisión del agente, ajustables): una tarjeta cada 4 enemigos, 5 de la némesis y 3 del Guardián. Cuestan 3, 4, 5, 6 y 7 hasta el nivel 5, que es el máximo; después 12 y un 40 % más cada vez. Por nivel, la sombra suma 1 s, el fuego de la granada 0,4 s y 30 px, y el tiempo lento 0,3 s; por encima del máximo suman la mitad de tiempo.
  - La granada alcanza 280 px alrededor de Magda y deja fuego 1 s. Reemplaza el "todos los enemigos visibles" de S14, para que el rango pueda crecer.
- **S20 Dificultad.** Usuario: "conforme aumenta hagamos una opcion para aumentar la dificultad". Eligió: la elige el jugador junto al personaje; los niveles más duros se abren al crecer y dan más tarjetas y más puntos.
  - Peregrino (siempre), Penitente (nivel 2: salud x1,5, ritmo x1,12, puntos x1,5, tarjetas x2) y Eclipse (nivel 5: x2,2, x1,25, x2, x3).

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
