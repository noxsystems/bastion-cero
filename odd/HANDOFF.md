# Relevo: Bastión Cero

Piloto de 1 nivel para la Gentleman Game Jam. El nivel se juega completo, con jefe y victoria.
Tiene pantallas, crecimiento, némesis, sonido y ranking. Falta que lo pruebe una persona y publicarlo.

**El usuario preguntó qué falta de las consignas completas de la jam.** Está en "Qué falta para la jam"; todavía no decidió cuánto ampliar.

## Leer primero

1. `odd/tasks/bastion-cero-pilot.md`: especificación (`S#`), tareas (`T#`) y pedidos textuales del usuario (`L#`).
2. `/mnt/c/Users/Jesus/Downloads/contra.txt`: consignas de la jam.

Rama `feat/pilot`, sin remoto. `main` todavía no tiene commits.

## Estado

| Tarea | Estado |
|---|---|
| T1 a T5: personajes, movimiento, armas, enemigos, habilidades, animaciones | Hecho |
| T6: castillo, enemigos, emboscadas y jefe, todo con arte final | Hecho |
| T7: pantallas, HUD, pausa y ranking con iniciales | Hecho |
| T10 y T11: tarjetas de crecimiento, habilidades al máximo y dificultad | Hecho |
| T12: némesis de cada personaje, a mitad del nivel | Hecho |
| T8: música, efectos y silenciar | Hecho |
| T9: partida completa de inicio a victoria y a Game Over | Hecho en navegador automático; falta que la juegue una persona |
| Publicar: repo de GitHub y enlace jugable | Pendiente; pedir permiso al usuario |

## Qué falta para la jam

| Consigna | Tenemos | Falta |
|---|---|---|
| 10 niveles, cada uno con ambientación y mecánica nueva | 1 | 9 |
| Un jefe distinto por nivel | El Guardián (y 3 némesis a mitad de nivel) | 9 |
| Jefe final con al menos 3 fases | El Guardián tiene 2 | El jefe final |
| Mínimo 8 tipos de enemigos | 4 | 4 |
| Repositorio de GitHub y enlace jugable | Nada publicado | Los dos |
| Tecnologías, IA usadas y tiempo de desarrollo | Sin escribir | README |

Personajes, mecánicas, armas, interfaz y sonido están cumplidos. No hay ningún punto extra de la lista; los más baratos son joystick y código Konami.

Propuesta hecha al usuario, sin respuesta: publicar este nivel ya, sumar niveles terminados de a uno, y joystick y Konami entre medio.

## Siguiente paso

1. Preguntar lo que está abierto abajo; la fecha de entrega define cuántos niveles entran.
2. Con permiso para publicar: README con los datos de entrega, repositorio y sitio estático (`pnpm build` genera `dist/`). Si se sirve en una subcarpeta, como GitHub Pages, hay que configurar `base` en Vite y comprobar las rutas de `public/`.
3. Para sumar niveles: hoy `PlayScene` tiene fijos el mapa (`CASTLE_LEVEL`), el nombre, la canción y el jefe, y `Backdrop` un solo fondo. Primero hay que pasar eso a datos por nivel, y llevar puntos, vidas y arma de un nivel al otro.

## Lo que sabe el que terminó

- Los números de crecimiento están en `src/core/growth.ts`, los de dificultad en `src/core/difficulty.ts` y los de cada némesis en `src/core/nemesis.ts`.
- Ranking, tarjetas, última firma y silencio se guardan en el navegador con el prefijo `bastion-cero.`. Lo mal formado se descarta.
- `PlayScene.now` cuenta solo el tiempo jugado. Con el reloj de Phaser, las habilidades se recargaban durante la pausa.
- Las teclas 1, 2 y 3 cambian de personaje solo en el nivel de pruebas (`?level=test`).
- El sonido se sintetiza en `src/systems/Audio.ts`; las canciones son texto en `src/core/songs.ts`. No hay archivos de audio.
- La consigna de 8 enemigos y 10 niveles es del juego completo, no de este piloto (S1).

## Detalles menores pendientes

Los dejó la última revisión; ninguno bloquea.

- `burn` en `src/core/abilities.ts`: con cuadros fraccionarios y una duración múltiplo exacto de 450 ms puede perder el último daño del fuego.
- `assets-src/nemesis.sh`: guardar cada proceso con `$!`; uno que falla muy rápido podría no contarse.
- `tools/smoke-nemesis.ts`: las pruebas de sala cerrada no exigen que el jugador se haya movido, y la de premio único mide los puntos después del golpe y no antes.
- Falta una prueba de que Sibila dispare justo a los enemigos marcados cuando hay más de tres.

## Preguntas abiertas para el usuario

- ¿Cuándo es la entrega? No figura en las consignas.
- ¿Se publica ya? ¿Repositorio público?
- ¿Cuántos niveles se hacen: los 10 o menos y más pulidos?
- ¿La dificultad del nivel, de las némesis y del jefe es fácil, justa o difícil?
- ¿La música y el volumen de los efectos le gustan? Ninguna prueba puede decirlo.
- Decisiones del agente que puede querer cambiar: números de S19 y S20, enemigos (S13), recargas (S14) y jefe (S16).

## Comandos

```bash
pnpm dev --port 5199   # juego en http://localhost:5199 ; ?level=test abre el nivel de pruebas
pnpm test              # reglas, 150 pruebas
pnpm build
export CHROMIUM_PATH=$(ls -d ~/.cache/ms-playwright/chromium-1243/chrome-linux*/chrome)
pnpm smoke /tmp/salida         # unos 180 s, 83 comprobaciones; la carpeta debe existir
pnpm smoke:castle /tmp/salida   # nivel completo, de inicio a victoria
pnpm smoke:screens /tmp/salida  # todas las pantallas y el ranking
pnpm smoke:growth /tmp/salida   # tarjetas, habilidades al máximo y dificultad
pnpm smoke:nemesis /tmp/salida  # los tres duelos y el sonido
```

`CHROMIUM_PATH` hace falta porque el Chromium propio de Playwright no está descargado.

## Código

- `src/core`: reglas puras con pruebas. `src/systems`: las conecta a Phaser. `src/scenes/PlayScene.ts`: une todo.
- `src/core/level.ts`: mapas en texto; el comentario explica cada símbolo.
- Forma de trabajo: prueba primero, y cada comportamiento nuevo se comprueba en `tools/smoke*.ts`.

## Arte

1. `assets-src/*.sh` pide las hojas a Codex y conserva las que ya existen. Para redibujar una, borrarla y correr su script. Cada imagen tarda entre 2 y 8 minutos y usa unos 27 a 65 mil tokens de la cuenta del usuario.
2. `pnpm sprites:build`, `pnpm level:build` y `pnpm effects:build` limpian el fondo magenta y generan `public/`.
3. El cuadro 1 de cada hoja es siempre la pose de pie: fija la escala.
4. El usuario quiere ver los diseños nuevos antes de animarlos.

## Trampas conocidas

- Revisión de Gentle AI: el cambio completo supera su límite de tamaño y reintentar no sirve. Se revisa commit por commit en un `git worktree` temporal. Aprobados: `cc5795a` y `4525b8b` con `5ae7d0f`, y `a67c138`.
- Las pruebas de navegador que saltan directo a la sala del Guardián despiertan también a la némesis: derrotarla antes.
- Una comprobación con tiempo fijo puede fallar si la máquina va lenta: esperar el estado, no los milisegundos.
- El editor puede marcar errores viejos por `sprites.json` después de generar sprites. Vale lo que diga `tsc`.
- Un filtro de seguridad bloquea comandos con textos que parecen archivos de claves, aunque sean propiedades del código. El usuario autorizó usar otro nombre (`shown`).
- `/mnt/c/...` y `~/.cache/ms-playwright` quedan fuera del repo: solo existen en esta máquina.
