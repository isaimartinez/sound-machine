# The prompt for content-machine

To paste in a new session of `~/repos/content-machine`. In Spanish because the owner pastes it. The paths work once this is in `main`.

Since 2026-12-27 this work is part of the sound phase of content-machine, so it does not have to be pasted in a new session.

```text
Quiero que content-machine pueda usar la música de sound-machine con sus tiempos exactos, en lugar de adivinar el ritmo.

Lee primero, en este orden:
1. CLAUDE.md y docs/STATUS.md de este repo.
2. /Users/isai/repos/sound-machine/docs/content-machine.md, la guía: archivos, cuadros, golpes, música con voz y licencias.
3. /Users/isai/repos/sound-machine/examples/content-machine/, un fondo y una canción de ejemplo. Los audios no están en git:
   se hacen con `npm run example` dentro de /Users/isai/repos/sound-machine (tarda menos de un minuto).

Qué hacer:
1. Si junto a la canción hay un beats.json de sound-machine (version 1, source "score"), usa sus tiempos para los cortes y
   los acentos, y no corras librosa. Si no hay, todo sigue como hoy. Una versión que no conoces es un error claro.
2. Que assets.json acepte una canción mía hecha con sound-machine, con su credits.json como comprobante. Hoy "own" no vale
   para música. Propón la forma más simple y dímela antes de cambiar el esquema.
3. Prueba con el fondo de ejemplo y una voz de las que ya usas, con los niveles que content-machine ya trae (gainDb y
   duckDb de siempre). No los cambies: el oído lo pongo yo.

Reglas:
- La voz y la mezcla las hace content-machine. sound-machine solo entrega la música: no cambies nada en ese repo y no
  importes su código, solo lee sus archivos.
- La voz manda: ninguna palabra se corta ni se mueve por caer en un golpe.
- Una rama, sin push ni pull request hasta que yo diga. No grabes ni me pidas mi voz. Si la GPU está ocupada, espera.

Está listo cuando:
- El mismo video sale con y sin beats.json, y me dices cuántos cortes cayeron en un golpe y el error más grande en cuadros
  y en milisegundos.
- Hay una prueba que falla si un golpe se mueve a propósito.
- El video final trae sus créditos, y la exportación se detiene si falta el credits.json.
- Me pasas el video para escucharlo, con lo que no pudiste verificar. No me digas que suena bien: eso lo decido yo.
```
