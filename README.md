# Bastión Cero

[![Sunrev, Magda y Sibila frente al castillo](public/media/title.jpg)](https://noxsystems.github.io/bastion-cero/)

Run & gun 2D en pixel art, para la Gentleman Game Jam: 10 niveles, 3 vidas.

El Bastión era el último refugio del desierto. Su rey, al morir, le dejó una sola orden a la máquina que cuidaba el castillo: «Que nadie muera». Entonces algo entró en ella.

**[Jugar en el navegador](https://noxsystems.github.io/bastion-cero/)** (computadora o celular) · **[Ver el tráiler, de un minuto](https://noxsystems.github.io/bastion-cero/media/trailer.mp4)**

![Peleas con seis de los jefes](public/media/bosses.gif)

| | |
|---|---|
| ![Dos jugadores contra el Guardián del Portón](public/media/together.jpg) | ![El Rey Máquina en su trono](public/media/king.jpg) |
| ![La Dama de Escarcha en la Torre helada](public/media/frost.jpg) | ![El Observatorio, con gravedad reducida](public/media/observatory.jpg) |

## Cómo se juega

| Tecla | Acción |
|---|---|
| Flechas o WASD | Moverse y apuntar |
| Espacio o K | Saltar |
| Abajo | Agacharse |
| Abajo + Espacio | Bajar de una plataforma |
| J o X | Atacar |
| L o C | Habilidad (Sunrev: mantener para invocar) |
| Q | Cambiar de arma |
| Shift | Caminar |
| Esc o P | Pausa |
| M | Silenciar |

### En el celular

El mismo enlace, con el teléfono acostado. El pulgar izquierdo mueve y apunta; a la derecha están los botones de saltar, atacar, habilidad, cambiar de arma y pausa. Desde el menú del navegador se puede agregar a la pantalla de inicio, y abre a pantalla completa.

Al perder las tres vidas se continúa desde el nivel donde caíste, con el puntaje en cero.

### De a dos

En la computadora, **2 JUGADORES** en el menú. Cada uno lleva sus vidas y su arma; la granada de Magda cura a los dos.

| | Moverse | Atacar | Saltar | Habilidad | Cambiar de arma |
|---|---|---|---|---|---|
| Jugador 1 | WASD | F | G o Espacio | H | R |
| Jugador 2 | Flechas | J | K | L | U |

### Con joystick

A salta, X ataca, B usa la habilidad, Y cambia de arma y Start pausa. De a dos, el único joystick es del jugador 2; con dos, hay uno para cada uno.

### Secretos

- Las piedras agrietadas se rompen a golpes. En cada nivel hay una, más difícil de ver, que esconde algo.
- Hay 14 logros, y un código secreto que los de la vieja escuela ya conocen. En el celular, el sol del título es muy cosquilloso.

## Personajes

| | Arma | Habilidad |
|---|---|---|
| **Sunrev** | Espada | Copia la técnica del último enemigo vencido o invoca su sombra |
| **Magda Trueno** | Ametralladora | Granada que barre enemigos y proyectiles, y la cura |
| **Sibila** | Dron de soporte | Frena el tiempo, ve los ataques y se teletransporta |

Cada uno enfrenta a su propia némesis en el primer nivel, crece con tarjetas que se guardan entre partidas y tiene su final.

## Niveles

| N | Lugar | Novedad | Jefe |
|---|---|---|---|
| 1 | El Portón | Combate básico y némesis | El Guardián del Portón |
| 2 | Arrabal en ruinas | Vigías en las ventanas | La Campanera |
| 3 | Catacumbas | Plataformas móviles | El Osario |
| 4 | Armería | Cuchillas y gárgolas torreta | El Maestro Armero |
| 5 | Campo de justas | Jinetes a vapor | El Justador |
| 6 | Torre helada | Hielo | La Dama de Escarcha |
| 7 | Gran Forja | Cintas transportadoras | El Herrero |
| 8 | Cripta del alquimista | Engendros que se dividen | La Quimera |
| 9 | Observatorio | Gravedad reducida | El Astrónomo |
| 10 | Sala del trono | Combate final, en tres fases | El Rey Máquina |

Lo que un nivel enseña vuelve mezclado más adelante: cuchillas sobre las cintas de la Forja, plataformas sobre los fosos, gárgolas en el Observatorio.
Cada jefe después del Guardián combina al menos cuatro ataques, sin repetir el mismo dos veces seguidas. Todos se anuncian y se pueden esquivar.

Cinco armas, tres potenciadores, ocho tipos de enemigos, tres dificultades, logros y ranking local.

## Tecnologías

- [Phaser 4](https://phaser.io), TypeScript y Vite.
- Vitest para las reglas del juego y Playwright para probarlo en un navegador.
- Música y efectos sintetizados con Web Audio: no hay archivos de sonido.
- Tipografías Jacquard 24 y Jersey 10, de Google Fonts.

## Herramientas de IA

- **Pi** con **Claude** (Anthropic): código, niveles, música y pruebas.
- **Codex CLI** (OpenAI), con generación de imágenes: personajes, enemigos, jefes y fondos.

Los diseños de los personajes, los enemigos y los jefes, y la historia, se decidieron con el autor. No se usaron recursos de otros juegos.

## Tiempo de desarrollo

Unas 10 horas y media, entre el 21 y el 22 de diciembre de 2026, con agentes de IA.

Parte de ese tiempo fue espera: para cuidar la memoria del equipo, las pruebas de navegador corrieron de a una. Sin ese límite estimamos unas 9 horas.

## Desarrollo

```bash
pnpm install
pnpm dev          # http://localhost:5173 ; ?level=test abre el nivel de pruebas
pnpm test
pnpm build        # sitio estático en dist/
pnpm trailer:build  # graba el tráiler y las capturas; necesita ffmpeg
pnpm smoke:story  # una de las pruebas en navegador; las demás están en package.json
```

Las pruebas de navegador usan el Chromium de Playwright, o el que indique `CHROMIUM_PATH`.
