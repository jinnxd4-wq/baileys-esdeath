# Baileys Esdeath

Librería de WhatsApp del bot Esdeath, por Jinn.

Versión **7.3.1-esdeath.2**. Cambios en `CHANGELOG.md`. Licencia en `LICENSE`.

## Qué trae

- Reintentos de mensajes moderados (3, cada 750 ms).
- Pausa de 1,5 s solo entre las fotos y videos de un álbum (`albumItemDelayMs`). Todo lo demás sale al instante.
- La sesión queda marcada como registrada al vincular, por QR o por código.
- Atajos de mensajes: álbumes, listas, botones y packs de stickers.
- **Escudo:** si WhatsApp limita la cuenta, solo se frenan los mensajes a chats nuevos hasta que se levante. Grupos, canales y chats conocidos siguen normal. `TIMELOCK_MODE=full` frena todo.

## Instalar

```bash
npm install github:jinnxd4-wq/baileys-esdeath
```

Se usa igual que Baileys 7: `import makeWASocket from "baileys-esdeath"`.
