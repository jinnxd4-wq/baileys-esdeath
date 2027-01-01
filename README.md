# Baileys Esdeath

Librería de WhatsApp creada por **Jinn** para su bot Esdeath.

Versión **2.6.233** (la misma del bot). Cambios en `CHANGELOG.md`.

## Qué trae

- Reintentos de mensajes moderados (3, cada 750 ms).
- Pausa de 1,5 s solo entre las fotos y videos de un álbum (`albumItemDelayMs`). Todo lo demás sale al instante.
- La sesión queda marcada como registrada al vincular, por QR o por código.
- Atajos de mensajes: álbumes, listas, botones y packs de stickers.
- Secretos de mensajes guardados en su propia memoria: cada sub-bot ya no retiene bloques de 8 KB por secreto.
- **Escudo:** si WhatsApp limita la cuenta, solo se frenan los mensajes a chats nuevos hasta que se levante. Grupos, canales y chats conocidos siguen normal. `TIMELOCK_MODE=full` frena todo.

## Instalar

```bash
npm install github:jinnxd4-wq/baileys-esdeath
```

```js
import makeWASocket from "baileys-esdeath"
```

---
Creado por Jinn.
