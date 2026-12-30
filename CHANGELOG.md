# Baileys Esdeath — CHANGELOG

Librería de WhatsApp de Esdeath, basada en Baileys 7.3.1 (licencia en `LICENSE`).

## 7.3.1-esdeath.2 — 2026-12-30

1. **Escudo de restricción** (`lib/Esdeath/index.js`): cuando WhatsApp avisa que limitó la cuenta
   (`connection.update` → `reachoutTimeLock`), esa restricción solo impide **empezar chats nuevos**.
   - **Modo ligero (por defecto):** se frenan solo los envíos a privados con los que la cuenta nunca habló
     (error `ESDEATH_TIMELOCK`). Grupos, canales, la propia cuenta y los privados que ya escribieron o
     recibieron mensajes siguen normales. La cuenta recuerda con quién habló (mensajes que llegan y envíos
     que salen), también tras reconectar en el mismo proceso.
   - **Modo total:** `TIMELOCK_MODE=full` en el panel (o `timelockMode: 'full'`) pausa todo envío.
   - Se levanta solo cuando WhatsApp lo quita o vence; sin hora de fin se revisa cada 30 min.
   - `{ esdeathTimelockBypass: true }` deja pasar UN envío (aviso al dueño). `sock.esdeathTimelock()` da el estado.
2. **Fallo del oficial arreglado:** el error 463 y el código de restricción tienen el mismo valor, así que el
   oficial nunca revisaba la restricción tras un 463. Ahora la revisa, como mucho una vez cada 5 min por cuenta.

## 7.3.1-esdeath.1 — 2026-12-30

Objetivo: que la conexión se comporte por lo menos como la que Esdeath usó hasta la
v2.6.218 sin suspensiones, sin perder lo que da el oficial 7.3.1. Cada cambio lleva un comentario
`Baileys Esdeath` en el código.

1. **Reintentos suaves** (`lib/Defaults/index.js`): `maxMsgRetryCount` 5 → **3** y
   `retryRequestDelayMs` 250 → **750 ms**. El oficial pedía reintentos de mensajes no descifrados más veces
   y 3× más rápido.
2. **Pausa entre fotos/videos de un álbum** (`lib/Esdeath/index.js`, `albumItemDelayMs`, por defecto
   **1500 ms**). Solo entre items del mismo álbum; **ningún otro envío espera**.
   Se puede cambiar por envío con `{ delayMs }` en las opciones.
3. **`registered: true` en toda vinculación exitosa** (`lib/Utils/validate-connection.js`), por QR o por
   código. El oficial solo lo marcaba con código; con QR la sesión quedaba `registered:false`
   y el bot la reconectaba siempre con el perfil de vinculación.
4. **Atajos de mensajes integrados** (`lib/Esdeath/index.js`): álbum como lista, lista con `sections`,
   `buttons`, `interactiveButtons` y pack `{ cover, stickers }` se convierten al formato oficial dentro de la
   librería (antes lo hacía `lib/baileysCompat.js` del bot). Mismas reglas exactas. El socket queda marcado
   con `Symbol.for("esdeath.baileysCompat.patched")` para que el adaptador del bot no convierta dos veces.
5. Exporta `ESDEATH_BAILEYS` (nombre/versión/base) y `convertLegacyContent`.
6. `package.json` sin scripts de compilación/instalación ni devDependencies (no hacen falta; el código ya
   viene compilado). Se quitaron los `.d.ts` (tipos de TypeScript, no se usan al ejecutar).

**No cambia:** protocolo, cifrado, keepalive, versión de WhatsApp Web, identidad del navegador (la decide
el bot), reconexión, ni nada más del oficial.

Ninguna librería puede garantizar cero baneos: WhatsApp también mira cómo se usa cada cuenta.
