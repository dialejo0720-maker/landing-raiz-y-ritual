# Landing Raíz y Ritual

Esta es la página de ventas del Método Raíz y Ritual. Cada cambio que se guarda aquí (en la rama `main`) se publica solo en Netlify en 1 o 2 minutos.

## Cómo hacer un cambio pequeño desde GitHub

**Cambiar un texto**
1. Abre `index.html` y toca el lápiz ✏️ (Edit).
2. Busca el texto con Ctrl+F, cámbialo y toca **Commit changes**.
3. En el mensaje, escribe qué cambiaste, por ejemplo "Cambio título del hero".

**Cambiar una imagen**
1. Entra a `assets/img/`, toca **Add file → Upload files** y sube la imagen nueva **con otro nombre** (por ejemplo, `hero-kit-3.jpg`). Las imágenes quedan guardadas un año en el navegador de quien visita, así que si reemplazas una con el mismo nombre, mucha gente seguirá viendo la vieja.
2. En `index.html`, cambia el nombre viejo por el nuevo.

**Volver atrás**
Cada cambio queda guardado en el historial (pestaña **Commits**). Si algo se rompe, avísale a Alejandro y él lo revierte en un minuto.

## Lo que mejor no tocar
- `netlify/functions/meta-capi.js` y los bloques `<script>` de `index.html`: ahí están el píxel de Meta y el seguimiento de compras.
- Los enlaces que van a `pay.hotmart.com`: son el checkout.
- `netlify.toml`: la configuración del sitio.

El token de Meta **no** está en este repositorio. Está guardado en Netlify (Environment variables) y no debe pegarse aquí.
