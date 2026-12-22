# Relevo: Bastión Cero

Run & gun para la Gentleman Game Jam. El nivel 1 está completo y se juega de inicio a victoria.
Ahora se amplía a **10 niveles**, con entrega **en 3 días o menos desde el 2026-12-21**. Publicar: **todavía no**.

## Empezar por acá

Seguir por "Siguiente paso".

Leer antes: `odd/tasks/bastion-cero-pilot.md` (especificación `S#`, tareas `T#`, pedidos textuales `L#`). Consignas de la jam: `/mnt/c/Users/Jesus/Downloads/contra.txt`.

Rama `feat/pilot`, sin remoto. `main` todavía no tiene commits.

## Historia

Definida con el usuario: S24 (L49 y L50). Un ente consumió al Rey Máquina y somete a la humanidad a través de él.
El ente es desconocido y el final queda abierto, para poder continuar la historia (L51).

## Estado

| Qué | Estado |
|---|---|
| Nivel 1, némesis, crecimiento, dificultad, sonido, ranking | Hecho |
| Pasar de un nivel a otro y continuar desde donde se cayó (T13) | Hecho; falta sumar niveles a la lista |
| Personajes redibujados con `gpt-6.3-astra` (T21) | Hecho |
| Nitidez: 1920x1080 y arte al doble de detalle (T23) | Hecho |
| Ajustes: volúmenes, pantalla completa, temblor (T24) | Hecho |
| Guardián de Sunrev solo tras vencerlo, con 20 s de espera (T25) | Hecho; se podrá usar cuando exista el nivel 2 |
| Nivel 1 más largo: 15 pantallas | Hecho |
| Diseños y animaciones de 4 enemigos y 9 jefes (T14) | Dibujados y aprobados; **no están en el juego** |
| Historia (T27) | Definida; falta contarla en el juego |
| Fondo y jefe propios por nivel (T26) | Pendiente |
| Enemigos y mecánicas nuevas, niveles 2 a 10, jefes (T15 a T18) | Pendiente |
| Campaña completa y README de entrega (T19, T20) | Pendiente |

## Siguiente paso

Orden recomendado; siempre queda una versión que se puede terminar.

1. **Temas de nivel.** `Backdrop`, `Level` y `tools/build-level.ts` usan un solo fondo y un solo suelo. Pasarlos a un tema por nivel en `Stage` (`src/core/stages.ts`).
2. **Jefe genérico.** Tomar como base la némesis (`src/core/nemesis.ts`, `src/systems/Nemesis.ts`): una tabla por jefe con salud, tamaño, fases y ataques. No tocar el Guardián: Sunrev usa sus poses. `Battle` elige el jefe según el nivel.
3. **Enemigos nuevos**, uno por nivel: Vigía (2), Gárgola (4), Jinete (5), Engendro (8). Archivos: `core/enemies.ts`, `enemyPoses.ts`, `score.ts`, `abilities.ts` (técnica que copia Sunrev), `systems/Abilities.ts`, `Battle.ts` (símbolo), `level.ts` y `tools/build-sprites.ts`.
4. **Nivel 2, Arrabal en ruinas**, con La Campanera. Después, de a uno.
5. **Mecánicas.** Hielo, cintas y poca gravedad tocan `PlayScene.move()`. Las plataformas móviles son lo más arriesgado.

Cada hoja de jefe tiene 5 cuadros, mirando a la izquierda:

- `fight`: quieto, aviso, golpe, especial, agotado.
- `move`: quieto, tres de paso, derrotado.
- Enemigos: están descritos en `assets-src/campaign.sh`.

## Preguntas abiertas para el usuario

- En ajustes, ¿quiere cambiar las teclas?
- ¿La dificultad es fácil, justa o difícil? ¿Le gustan la música y los volúmenes?

## Revisión de Gentle AI

Está activada y marca como pendiente el rango `4250698..HEAD`, por los scripts nuevos de `assets-src`. No se hizo: necesita el permiso del usuario. El cambio completo puede superar su límite de tamaño; se revisa commit por commit en un `git worktree` temporal.

## Comandos

```bash
pnpm dev --port 5199   # http://localhost:5199 ; ?level=test abre el nivel de pruebas
pnpm test              # reglas, 159 pruebas
pnpm build
export CHROMIUM_PATH=$(ls -d ~/.cache/ms-playwright/chromium-1243/chrome-linux*/chrome)
pnpm smoke:campaign /tmp/salida   # paso de nivel y continuar; la carpeta debe existir
pnpm smoke:settings /tmp/salida
pnpm smoke:castle /tmp/salida     # nivel 1 completo
pnpm smoke:screens /tmp/salida
pnpm smoke:growth /tmp/salida
pnpm smoke:nemesis /tmp/salida
pnpm smoke /tmp/salida            # la más larga, unos 3 minutos
```

## Lo que conviene saber

- `src/core`: reglas puras con pruebas. `src/systems`: las conecta a Phaser. `src/scenes/PlayScene.ts`: une todo.
- "Nivel" del personaje es su crecimiento (`level`). Los niveles de la campaña se llaman `stage` en el código.
- Toda escena hereda de `GameScene`. Las posiciones van en 640x360; `ZOOM` agranda el lienzo. Toda imagen nueva lleva `.setScale(ART_SCALE)`.
- El suelo tiene dos capas: una detallada que se ve y otra invisible que choca.
- Una emboscada a menos de 6 casilleros de una sala de duelo se cancela.
- Lo guardado en el navegador lleva el prefijo `bastion-cero.`. Lo mal formado se descarta.

## Arte

1. `assets-src/*.sh` pide las hojas a Codex con `gpt-6.3-astra` y conserva las que ya existen. Para redibujar una, borrarla y correr su script.
2. `pnpm sprites:build`, `pnpm level:build` y `pnpm effects:build` limpian el fondo magenta y generan `public/`.
3. El cuadro 1 de cada hoja es siempre la pose de pie: fija la escala.
4. El usuario quiere ver los diseños nuevos antes de animarlos.

## Trampas conocidas

- **Pruebas de navegador:** corren con el lienzo chico (`VITE_ZOOM=1`), porque sin placa de video el grande va a unos 10 cuadros por segundo. Si editás `src` mientras corren, se alteran: usar una copia de la carpeta.
- **Tiempos fijos:** si la máquina va lenta, fallan. Esperar el estado, no los milisegundos.
- **Sonido en WSL:** el servidor de audio se traba tras unos 40 s y congela el reloj. `smoke-nemesis` lo evita con `PULSE_SERVER`.
- **`pgrep -f` en un script** se encuentra a sí mismo y espera para siempre.
- `/mnt/c/...` y `~/.cache/ms-playwright` quedan fuera del repo: solo existen en esta máquina.

## Detalles menores pendientes

- `burn` en `src/core/abilities.ts`: con cuadros fraccionarios y una duración múltiplo exacto de 450 ms puede perder el último daño del fuego.
- `assets-src/nemesis.sh`: guardar cada proceso con `$!`; uno que falla muy rápido podría no contarse.
- `tools/smoke-nemesis.ts`: las pruebas de sala cerrada no exigen que el jugador se haya movido.
- Falta una prueba de que Sibila dispare justo a los enemigos marcados cuando hay más de tres.
