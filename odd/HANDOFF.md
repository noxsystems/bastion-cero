# Relevo: Bastión Cero

Piloto de 1 nivel para la Gentleman Game Jam. El nivel se juega completo, con jefe y victoria.
Faltan las pantallas, el ranking, el sonido y publicar.

## Leer primero

1. `odd/tasks/bastion-cero-pilot.md`: especificación (`S#`), tareas (`T#`) y pedidos textuales del usuario (`L#`).
2. `/mnt/c/Users/Jesus/Downloads/contra.txt`: consignas de la jam.

Rama `feat/pilot`, sin remoto. `main` todavía no tiene commits.

## Estado

| Tarea | Estado |
|---|---|
| T1 a T5: personajes, movimiento, armas, enemigos, habilidades, animaciones | Hecho |
| T6: castillo, enemigos, emboscadas y jefe, todo con arte final | Hecho |
| T7: inicio, selector, instrucciones, pausa, Game Over, victoria, HUD con puntuación y nivel, ranking local | **Sigue** |
| T8: música, música de jefe, efectos, silenciar | Pendiente |
| T9: partida completa de inicio a victoria y a Game Over | Pendiente |
| Publicar: repo de GitHub y enlace jugable | Pendiente; pedir permiso al usuario |

## Lo que sabe el que terminó

- **T7:** los personajes se cambian con 1, 2 y 3 en `PlayScene.chooseHero`. Es provisorio: lo reemplaza el selector, pero las pruebas de navegador usan esas teclas.
- **T7:** no hay puntuación. `Battle.onDefeat` ya avisa cada enemigo derrotado.
- **T7:** el fin de partida es un texto simple en `PlayScene.endRun`.
- **T8:** no hay nada de audio. Las consignas prohíben usar música de otros juegos.
- La consigna de 8 enemigos y 10 niveles es del juego completo, no de este piloto (S1).

## Preguntas abiertas para el usuario

- ¿La dificultad del nivel y del jefe es fácil, justa o difícil? Se preguntó y no respondió.
- Decisiones del agente que puede querer cambiar: datos de enemigos (S13), recargas (S14), jefe (S16) y sombras de óxido (S3).
- No confirmó de forma explícita el stack ni que la granada cure a quien juega.

## Comandos

```bash
pnpm dev --port 5199   # juego en http://localhost:5199 ; ?level=test abre el nivel de pruebas
pnpm test              # reglas, 90 pruebas
pnpm build
export CHROMIUM_PATH=$(ls -d ~/.cache/ms-playwright/chromium-1243/chrome-linux*/chrome)
pnpm smoke /tmp/salida         # unos 180 s, 83 comprobaciones; la carpeta debe existir
pnpm smoke:castle /tmp/salida  # unos 60 s, 11 comprobaciones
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

- Un aviso del editor marca error en `Boss.ts:88` por `sprites.json`. Es viejo: `tsc` y el build pasan.
- La sesión que abrió este trabajo no podía lanzar subagentes que escriban, porque empezó antes de crear este repo. Una sesión nueva abierta en esta carpeta debería poder.
- Un filtro de seguridad bloquea comandos con textos que parecen archivos de claves, aunque sean propiedades del código. El usuario autorizó usar otro nombre (`shown`).
- `/mnt/c/...` y `~/.cache/ms-playwright` quedan fuera del repo: solo existen en esta máquina.
