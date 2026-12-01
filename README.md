# VISION MIX STUDIO

Sistema profesional de producción y proyección audiovisual local en tiempo real, inspirado en flujos de trabajo de **vMix** y **OBS Studio**.

## Capacidades principales (v1 Local — Sin streaming por Internet)

- **Preview y Program en tiempo real**: Compositor Canvas2D acelerado por GPU a 60fps con edición directa de capas en Preview (mover, redimensionar, rotar, recortar, opacidad y Picture-in-Picture).
- **Sistema de Transiciones**: `CUT`, `FADE`, `WIPE`, `SLIDE`, `ZOOM`, `CROSS ZOOM`, `FADE TO BLACK`, `STINGER`, duración configurable en milisegundos, `T-BAR` manual y botones `TAKE` / `AUTO`.
- **14 tipos de fuentes e inputs**: Video local, Imagen (PNG con transparencia alfa, JPG, WEBP), Audio (MP3/WAV), Cámara USB, Capturadora HDMI, Pantalla completa, Ventana específica, Navegador web, Presentaciones, Fondos de color/degradado, Video en bucle, Listas de reproducción, Textos/Títulos/Versículos y Reloj/Cronómetro.
- **Mezclador de Audio Web Audio API**: Volumen, ganancia en dB, balance L/C/R, Mute, medidores VU estéreo en tiempo real, Audio-Follow-Video (AFV), bus Master y selección de dispositivo de salida.
- **Administrador de Pantallas Secundarias**: Detección automática de monitores, selección de monitor objetivo, resolución de salida, modo de señal (`PROGRAM`, `PREVIEW`, `MULTIVIEW`, `BLACK`) y ventana de salida limpia sin bordes ni controles (`ACTIVAR SALIDA DE PROYECCIÓN` / `DETENER SALIDA`).
- **Multiview y Atajos Configurables**: Vista de monitoreo simultáneo y atajos (`F1` CUT, `F2` FADE, `F3` BLACK, `F4` Salida, `Espacio` Play/Pause, `ESC` salir de pantalla completa).
- **Persistencia y Recuperación**: Guardado automático en `IndexedDB` + `localStorage`, exportación/importación de proyectos `.vmsproj.json` y recuperación ante cierre inesperado.

## Instalación y ejecución en desarrollo

```bash
npm install
npm run dev
```

## Compilación de aplicación web

```bash
npm run build
```

## Empaquetado e instalador para Windows (.exe) con Electron

1. Instalar Electron y Electron Builder como dependencias de desarrollo:

```bash
npm install -D electron electron-builder
```

2. Compilar la interfaz de producción:

```bash
npm run build
```

3. Ejecutar en modo escritorio local o generar el instalador NSIS para Windows:

```bash
npx electron electron/main.cjs
npx electron-builder --win --x64
```
