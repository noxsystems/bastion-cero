# Relevo: Bastión Cero

Run & gun para la Gentleman Game Jam. **El juego está completo**: 10 niveles, 10 jefes, historia y tres finales.
Entrega en 3 días o menos desde el 2026-12-21. Publicado con permiso del usuario (L62): https://noxsystems.github.io/bastion-cero/

Leer antes: `odd/tasks/bastion-cero-pilot.md` (especificación `S#`, tareas `T#`, pedidos textuales `L#`). Consignas de la jam: `/mnt/c/Users/Jesus/Downloads/contra.txt`.

Repositorio: https://github.com/noxsystems/bastion-cero. Cada push a `main` prueba, construye y publica (`.github/workflows/pages.yml`). `main` y `feat/pilot` parten del mismo commit.

## Estado

Todo guardado en git; no queda trabajo a medias ni procesos corriendo. Última comprobación, 2026-12-22 a las 02:38: 658 pruebas de reglas y 20 pruebas de navegador (662 comprobaciones) pasan.

## Preguntas abiertas para el usuario

- ¿Qué nivel o jefe se siente demasiado fácil o demasiado difícil? ¿Le gustan las canciones nuevas y los volúmenes?
- ¿Se hace la revisión de Gentle AI? Ver más abajo.
- ¿Quiere arte propio para el león y la cabra de la Quimera?

## Siguiente paso

1. **Que el usuario lo juegue entero.** Ninguna prueba mide si la dificultad es justa: los recorridos automáticos van con el personaje invulnerable y los jefes caen por daño directo. Tampoco escuchó nadie las canciones nuevas (`depths`, `iron`, `king`).
2. Ajustar lo que diga. Los números de cada jefe están en `src/core/bosses/specs.ts` y `attacks.ts`; los de los enemigos, en `src/core/enemies.ts`; los mapas, uno por archivo en `src/core/`.
3. Publicado. Falta compartir la entrega de la jam con los datos de `README.md`.
4. Puntos extra: están todos menos los niveles ocultos.

## Celular

Hecho (S31): mismo juego y mismo enlace, con controles táctiles en `src/systems/Touch.ts`. Prueba: `pnpm smoke:touch /tmp/salida`. Falta probarlo en teléfonos reales.

## Extras (S32 a S37)

- Correr usa 12 cuadros: `run.png` más `run-between.png`, entrelazados y con la misma paleta por `tools/sheet.ts`.
- `src/core/controls.ts` tiene las teclas de cada jugador. Los botones táctiles y el joystick aprietan esas teclas (`VirtualKeys`).
- `src/systems/Player.ts` es quien maneja a un personaje; `PlayScene` tiene uno o dos. Lo que la escena expone como `vitals`, `body`, etc. es el primer jugador, para las pruebas de navegador.
- Mapas: `%` piedra agrietada y `# Relevo: Bastión Cero

Run & gun para la Gentleman Game Jam. **El juego está completo**: 10 niveles, 10 jefes, historia y tres finales.
Entrega en 3 días o menos desde el 2026-12-21. Publicado con permiso del usuario (L62): https://noxsystems.github.io/bastion-cero/

Leer antes: `odd/tasks/bastion-cero-pilot.md` (especificación `S#`, tareas `T#`, pedidos textuales `L#`). Consignas de la jam: `/mnt/c/Users/Jesus/Downloads/contra.txt`.

Repositorio: https://github.com/noxsystems/bastion-cero. Cada push a `main` prueba, construye y publica (`.github/workflows/pages.yml`). `main` y `feat/pilot` parten del mismo commit.

## Estado

Todo guardado en git; no queda trabajo a medias ni procesos corriendo. Última comprobación, 2026-12-22 a las 02:38: 658 pruebas de reglas y 20 pruebas de navegador (662 comprobaciones) pasan.

## Preguntas abiertas para el usuario

- ¿Qué nivel o jefe se siente demasiado fácil o demasiado difícil? ¿Le gustan las canciones nuevas y los volúmenes?
- ¿Se hace la revisión de Gentle AI? Ver más abajo.
- ¿Quiere arte propio para el león y la cabra de la Quimera?
- ¿Quiere algún punto extra: joystick, código Konami, cambiar las teclas?

## Siguiente paso

1. **Que el usuario lo juegue entero.** Ninguna prueba mide si la dificultad es justa: los recorridos automáticos van con el personaje invulnerable y los jefes caen por daño directo. Tampoco escuchó nadie las canciones nuevas (`depths`, `iron`, `king`).
2. Ajustar lo que diga. Los números de cada jefe están en `src/core/bosses/specs.ts` y `attacks.ts`; los de los enemigos, en `src/core/enemies.ts`; los mapas, uno por archivo en `src/core/`.
3. Publicado. Falta compartir la entrega de la jam con los datos de `README.md`.
4. Puntos extra más baratos: joystick y código Konami. No están hechos.

## Celular

Hecho (S31): mismo juego y mismo enlace, con controles táctiles en `src/systems/Touch.ts`. Prueba: `pnpm smoke:touch /tmp/salida`. Falta probarlo en teléfonos reales.

 secreto. `level.test.ts` exige un secreto por nivel, y que se pueda terminar rompiendo las piedras o sin romperlas.
- **Sumar un logro:** una fila en `src/core/achievements.ts` y un `achieve("hecho")` donde ocurre.
- Pruebas: `pnpm smoke:extras` y `pnpm smoke:coop`.

## Historia

Definida con el usuario: S24 (L49 a L51). Un ente consumió al Rey Máquina y somete a la humanidad a través de él.
El ente es desconocido y el final queda abierto: ningún texto lo explica. Los textos están en `src/core/story.ts`.

## Decisiones del agente que el usuario puede querer cambiar

- La némesis aparece solo en el nivel 1 (S27).
- Patrones de los jefes (S26, S29), niveles (S30) y cómo se muestra la historia (S28).
- El león y la cabra de la Quimera son el mismo dibujo teñido; dos animales distintos piden arte nuevo.
- Las mitades del Engendro no dan puntos: los 300 del grande cubren los tres.
- El Rey Máquina recibe el doble cuando queda agotado, también en la tercera fase.

## Comandos

```bash
pnpm dev --port 5199   # http://localhost:5199 ; ?level=test abre el nivel de pruebas
pnpm test              # reglas, unos 30 s: prueba que cada ataque de jefe se puede esquivar
pnpm build
export CHROMIUM_PATH=$(ls -d ~/.cache/ms-playwright/chromium-1243/chrome-linux*/chrome)
pnpm smoke:full /tmp/salida magda   # campaña completa, 1 minuto; la carpeta debe existir
pnpm smoke:levels /tmp/salida       # recorre los niveles 3, 6, 7 y 9 con teclas reales
pnpm smoke:levels-b /tmp/salida armory   # también joust, crypt y throne
pnpm smoke:size /tmp/salida         # a tamaño real, 1920x1080
```

Las demás están en `package.json`: `smoke`, `castle`, `suburb`, `campaign`, `story`, `screens`, `settings`, `growth`, `nemesis`, `bosses`, `enemies` y `mechanics`.

## Lo que conviene saber

- `src/core`: reglas puras con pruebas. `src/systems`: las conecta a Phaser. `src/scenes/PlayScene.ts`: une todo.
- "Nivel" del personaje es su crecimiento (`level`). Los niveles de la campaña se llaman `stage` en el código.
- **Sumar un nivel:** un mapa en `src/core/` y una entrada en `STAGES`. `level.test.ts` lo revisa solo. Los símbolos y los límites de cada mecánica están explicados al principio de `src/core/level.ts`.
- **Sumar un jefe:** una fila en `BOSSES` y, si hace falta, un ataque en `ATTACKS`; su altura, en `tools/build-sprites.ts`.
- **Sumar un enemigo:** agregarlo a `ENEMY_KINDS`; `tsc` marca las tablas que faltan. Su conducta va en `step`.
- Toda escena hereda de `GameScene`. Las posiciones van en 640x360; `ZOOM` agranda el lienzo. Toda imagen nueva lleva `.setScale(ART_SCALE)`.
- Lo que se mueve sigue el `delta` del juego, nunca los relojes de Phaser: así respeta la pausa y el tiempo lento de Sibila.
- Lo guardado en el navegador lleva el prefijo `bastion-cero.`. Lo mal formado se descarta.

## Arte

1. `assets-src/*.sh` pide las hojas a Codex con `gpt-6.3-astra` y conserva las que ya existen. Para redibujar una, borrarla y correr su script. Usa tokens de la cuenta del usuario.
2. `pnpm sprites:build`, `pnpm level:build` y `pnpm effects:build` generan `public/`.
3. El cuadro 1 de cada hoja es siempre la pose de pie: fija la escala.
4. El usuario quiere ver los diseños nuevos antes de animarlos.

## Trampas conocidas

- **Memoria de WSL (L56):** correr las pruebas de navegador de a una. Con dos a la vez, además, los saltos automáticos llegan tarde y fallan.
- **Pruebas de navegador:** corren con el lienzo chico (`VITE_ZOOM=1`), salvo `smoke:size`. Si editás `src` mientras corren, se alteran: usar un `git worktree` con su propio `pnpm install --offline`.
- **Tiempos fijos:** si la máquina va lenta, fallan. Esperar el estado, no los milisegundos.
- **Sonido en WSL:** el servidor de audio se traba y congela el reloj. Se evita con `PULSE_SERVER`, como en `smoke-nemesis`.
- **`pgrep -f` en un script** se encuentra a sí mismo y espera para siempre.
- `/mnt/c/...` y `~/.cache/ms-playwright` quedan fuera del repo: solo existen en esta máquina.

## Revisión de Gentle AI

Aprobada hasta ba70b92. El rango `ba70b92..HEAD` figura como pendiente (unas 6.700 líneas) y no se hizo: espera la decisión del usuario, porque gasta tokens de sus cuentas. Completo supera el límite de tamaño y reintentar no sirve: se revisa por partes, un commit por vez, en un `git worktree` temporal. Conviene después de los ajustes que pida al jugar.

## Detalles menores pendientes

- `burn` en `src/core/abilities.ts`: con cuadros fraccionarios y una duración múltiplo exacto de 450 ms puede perder el último daño del fuego.
- `assets-src/nemesis.sh`: guardar cada proceso con `$!`; uno que falla muy rápido podría no contarse.
- `tools/smoke-nemesis.ts`: las pruebas de sala cerrada no exigen que el jugador se haya movido.
- Falta una prueba de que Sibila dispare justo a los enemigos marcados cuando hay más de tres.
- `tools/smoke-settings.ts`: la comprobación del temblor depende de la velocidad de la máquina.
