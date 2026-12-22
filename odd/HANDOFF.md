# Relevo: Bastión Cero

Piloto de 1 nivel para la Gentleman Game Jam. El nivel se juega completo, con jefe y victoria.
Tiene pantallas, crecimiento, némesis, sonido y ranking. Falta que lo pruebe una persona y publicarlo.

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

## Lo que sabe el que terminó

- Los números de crecimiento están en `src/core/growth.ts`, los de dificultad en `src/core/difficulty.ts` y los de cada némesis en `src/core/nemesis.ts`.
- Ranking, tarjetas, última firma y silencio se guardan en el navegador con el prefijo `bastion-cero.`. Lo mal formado se descarta.
- `PlayScene.now` cuenta solo el tiempo jugado. Con el reloj de Phaser, las habilidades se recargaban durante la pausa.
- Las teclas 1, 2 y 3 cambian de personaje solo en el nivel de pruebas (`?level=test`).
- El sonido se sintetiza en `src/systems/Audio.ts`; las canciones son texto en `src/core/songs.ts`. No hay archivos de audio.
- La consigna de 8 enemigos y 10 niveles es del juego completo, no de este piloto (S1).

## Preguntas abiertas para el usuario

- ¿La dificultad del nivel, de las némesis y del jefe es fácil, justa o difícil?
- ¿La música y el volumen de los efectos le gustan? Ninguna prueba puede decirlo.
- Decisiones del agente que puede querer cambiar: números de S19 y S20, enemigos (S13), recargas (S14) y jefe (S16).

## Comandos

```bash
pnpm dev --port 5199   # juego en http://localhost:5199 ; ?level=test abre el nivel de pruebas
pnpm test              # reglas, 148 pruebas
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

- El editor puede marcar errores viejos por `sprites.json` después de generar sprites. Vale lo que diga `tsc`.
- Un filtro de seguridad bloquea comandos con textos que parecen archivos de claves, aunque sean propiedades del código. El usuario autorizó usar otro nombre (`shown`).
- `/mnt/c/...` y `~/.cache/ms-playwright` quedan fuera del repo: solo existen en esta máquina.
