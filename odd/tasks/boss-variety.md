# Alcance de Sunrev y jefes más variados

Mejoras sobre el juego publicado. Rama `feat/boss-variety`; publicar (push a `main`) queda en manos del usuario.
Convenciones y trampas: `odd/HANDOFF.md`. Especificación previa: `odd/tasks/bastion-cero-pilot.md`.

## Specs

- **S1** "hay una diferencia un poco significativa entre el rango de ataque de sumrep y los otros dos personajes Esto hace que sea un poco más complejo pasar el nivel". La espada llega más lejos y golpea en todo lo que se ve de su dibujo. Sigue siendo un arma de cerca (S6 del piloto).
- **S2** "los jefes son algo repetitivos los los ataques". Cada uno de los nueve jefes de `BOSSES` suma dos ataques propios y deja de repetir el mismo ataque dos veces seguidas. Todo ataque se anuncia y se puede esquivar caminando y saltando.
- **S3** "utiliza Astra 6.3 con codex cli para las animaciones". Las poses de los ataques nuevos y sus proyectiles salen de Codex con `gpt-6.3-astra`, sobre los diseños ya aprobados (L41 del piloto).
- **S4** "los niveles Por así decirlo vamos a meterlo un poco de Candela". Los niveles que hoy tienen un solo recurso combinan alguno de los que ya existen.

## Tasks

- [x] **T1** (S1) Alcance de la espada. Inline. 7 pruebas de armas, `pnpm smoke` y `smoke:suburb` pasan.
- [x] **T2** (S3) Hojas `<jefe>-extra` y proyectiles (`assets-src/boss-extras.sh`). Codex. Revisadas a ojo; el engranaje se rehizo porque parecía una vida.
- [x] **T3** (S2) Ataques nuevos, patrones y prueba de que se esquivan. Subagente. 799 pruebas pasan; el esquive recorre todos los ataques de cada patrón.
- [x] **T4** (S2, S3) Poses y proyectiles en el juego. `smoke:bosses` (134) y vistos en gentle-browser. f288937, 05ae3c6.
- [x] **T5** (S4) Niveles 2, 3 y 5 a 10. Subagente. 05c7985, d4631e5.
- [x] **T6** Pasada final y relevo.

## Log

- **L1 (2026-12-26, usuario, mensaje de voz)** "Okay vamos a hacer unas mejoras en cuanto al videojuego en la primera de ellas siento que hay una diferencia un poco significativa entre el rango de ataque de sumrep y los otros dos personajes Esto hace que sea un poco más complejo pasar el nivel consume que los otros dos con surev otra cosa siento que los niveles los jefes son algo repetitivos los los ataques los niveles Por así decirlo vamos a meterlo un poco de Candela ya sabes utiliza Astra 6.3 con codex cli para las animaciones".
- **L2 (2026-12-26, agente)** Medido en el código: la espada llega a unos 102 px del cuerpo; las armas de Magda y Sibila, hasta el borde de la pantalla. El dibujo del corte mide 44 px de alto y golpeaba en 28.
- **L3 (2026-12-26, usuario)** "puedes usar gentle-browser para probar el juego". Se suma a las pruebas de navegador del repo.
- **L4 (2026-12-26, agente)** Las caídas del robot en `smoke:levels` venían de leer dos veces el mismo cuadro y cortar su propio salto; con la máquina tranquila, lo publicado y la rama cruzan Justas 4 de 4. Corregido en 05ae3c6. `smoke:levels-b` sin nombre de nivel falla también en lo publicado (Justas y Trono): correrlo de a un nivel.
- **L5 (2026-12-26, agente)** gentle-browser mostró que la Campanera y el Herrero quedaban en pose de vuelo ya en el piso. Corregido en 05ae3c6. Medido: la espada pega a 130 px del cuerpo del jefe.
- **L6 (2026-12-26, agente)** Pasada final: reglas, build y 428 comprobaciones de navegador en 12 pruebas pasan. Sin probar: la dificultad con una persona jugando. El Guardián del Portón y los niveles 1 y 4 no cambiaron.
- **L7 (2026-12-26, agente)** Revisión externa de 0ab12b8..0236b52 aprobada, con cuatro avisos menores. Corregidos dos: una púa ya hundida podía lastimar en su último cuadro, y la prueba de esquive no tenía límite de tiempo. Sin hacer: `assets-src/boss-extras.sh` no informa bien una hoja a medio generar, y falta una prueba de choque en el borde del corte de la espada.
