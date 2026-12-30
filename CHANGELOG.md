# Baileys Esdeath · Cambios

Librería de WhatsApp creada por Jinn para su bot Esdeath.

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
