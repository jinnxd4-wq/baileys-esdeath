# Baileys Esdeath · Cambios

Librería de WhatsApp creada por Jinn para su bot Esdeath.

## 2.6.233 · 2026-12-31 · Memoria limpia

1. **Secretos de mensajes sin desperdicio de RAM:** cada secreto (32 bytes, usado para reacciones, ediciones y votos) se copiaba en un trozo del bloque compartido de 8 KB y lo mantenía vivo entero. Con 1024 secretos por sub-bot eran unos 560 MB por cada 100 sub-bots. Ahora cada secreto vive en su propia memoria, también los leídos del disco. Mismos secretos, misma cantidad (1024), mismo comportamiento.
2. Marca `MessageSecretStore.ESDEATH_COMPACT_SECRETS` para que el bot sepa que ya viene arreglado.

## 2.6.229 · 2026-12-31 · Menos RAM 2

1. **Caché LID↔número con tope:** antes no tenía límite y crecía con las horas en cada sub-bot. Ahora guarda como máximo 10.000 entradas por socket (unas 5.000 personas); lo que sale se vuelve a leer de las llaves guardadas. Variable opcional `ESDEATH_LID_CACHE_MAX`.
2. **Escudo más ligero:** la lista de chats conocidos guarda 3.000 por cuenta (antes 50.000) y los usados hace poco se quedan. Variable opcional `ESDEATH_KNOWN_MAX`.

## 2.6.227 · 2026-12-30 · Escudo

1. **Escudo de restricción:** cuando WhatsApp avisa que limitó la cuenta, esa restricción solo impide **empezar chats nuevos**.
   - **Modo ligero (por defecto):** solo se frenan los envíos a privados con los que la cuenta nunca habló. Grupos, canales, la propia cuenta y los chats conocidos siguen normal. La cuenta recuerda con quién habló, también al reconectar.
   - **Modo total:** `TIMELOCK_MODE=full` en el panel (o `timelockMode: 'full'`) pausa todo envío.
   - Se levanta solo cuando WhatsApp lo quita o vence. Si no trae hora de fin, se revisa cada 30 min.
   - `{ esdeathTimelockBypass: true }` deja pasar un envío (aviso al dueño). `sock.esdeathTimelock()` da el estado.
2. **Revisión tras el error 463:** ahora se comprueba la restricción, como mucho una vez cada 5 min por cuenta.

## 2.6.226 · 2026-12-30 · Primera versión

1. **Reintentos suaves:** como máximo 3, cada 750 ms.
2. **Pausa entre fotos/videos de un álbum:** 1500 ms por defecto, solo entre items del mismo álbum. Ningún otro envío espera. Se puede cambiar por envío con `{ delayMs }`.
3. **`registered: true` en toda vinculación**, por QR o por código.
4. **Atajos de mensajes integrados:** álbum como lista, listas con `sections`, `buttons`, `interactiveButtons` y packs `{ cover, stickers }`.
5. Exporta `ESDEATH_BAILEYS` (nombre y versión) y `convertLegacyContent`.
