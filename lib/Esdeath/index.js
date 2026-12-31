/**
 * Baileys Esdeath · capa propia de Esdeath, creada por Jinn.
 *
 * 1. Atajos de mensajes que el bot Esdeath usaba antes y que el
 *    formato base no entiende (antes los convertía lib/baileysCompat.js del bot):
 *      - { album: [ {image|video, caption?}, ... ] }       → contenedor + items
 *      - { text, buttonText, sections, title?, footer? }    → nativeFlow single_select
 *      - { text|caption, buttons: [...] }                   → nativeFlow quick_reply
 *      - { text, interactiveButtons: [ {name, buttonParamsJson} ] }
 *      - { cover, stickers, name?, publisher?, description? } → stickerPack
 *    Mismas reglas que baileysCompat.js de la v2.6.219–225 (copiadas tal cual):
 *    solo se convierte si coincide EXACTO; todo lo demás pasa sin tocar.
 *
 * 2. Pausa entre cada foto/video de un álbum (1500 ms,
 *    configurable con `albumItemDelayMs` en el config o `delayMs` en las
 *    opciones del envío). SOLO álbumes: ningún otro mensaje espera.
 *
 * 3. Escudo de restricción (2.6.227): cuando WhatsApp avisa que limitó la
 *    cuenta (`connection.update` → `reachoutTimeLock.isActive`), esa restricción solo
 *    impide EMPEZAR chats nuevos. Modo "ligero" (por defecto): se rechazan solo los
 *    envíos a privados con los que esta cuenta nunca habló (error
 *    `code: "ESDEATH_TIMELOCK"`); grupos, canales, la propia cuenta y los privados
 *    que ya escribieron o recibieron mensajes siguen normales. Modo "total"
 *    (`timelockMode: 'full'` o TIMELOCK_MODE=full): se pausa todo envío.
 *    Se levanta solo cuando WhatsApp lo quita o llega `timeEnforcementEnds`; si no
 *    dice hasta cuándo, se vuelve a consultar cada 30 min (una consulta por vez).
 *    `{ esdeathTimelockBypass: true }` deja pasar un envío (el bot lo usa para UN
 *    aviso al dueño). `sock.esdeathTimelock()` devuelve el estado.
 *    Desactivable con `timelockGuard: false` en el config del socket.
 *
 * El socket queda marcado con Symbol.for("esdeath.baileysCompat.patched"), así
 * el baileysCompat.js del bot ve que ya está hecho y no convierte dos veces.
 *
 */
const PATCHED = Symbol.for('esdeath.baileysCompat.patched');

export const ESDEATH_BAILEYS = Object.freeze({
    name: 'baileys-esdeath',
    version: '2.6.229',
    nativeCompat: true,
    albumItemDelayMs: 1500,
    timelockGuard: true,
    timelockMode: 'light'
});

export const TIMELOCK_CODE = 'ESDEATH_TIMELOCK';
const TIMELOCK_RECHECK_MS = 30 * 60 * 1000;
// Restricciones por cuenta (id de la cuenta → { until, enforcementType }). Así una
// reconexión del mismo proceso (socket nuevo) no "olvida" que la cuenta sigue limitada.
const ACCOUNT_LOCKS = new Map();
// Chats privados con los que cada cuenta ya habló (id de la cuenta → Set de números/lids).
// Sobrevive a reconexiones del mismo proceso. Tope para no crecer sin fin.
const ACCOUNT_KNOWN = new Map();
// 2.6.229 · 3.000 por cuenta (antes 50.000), los menos usados salen primero.
const KNOWN_MAX = Math.max(500, Number(process.env.ESDEATH_KNOWN_MAX) || 3000);
function knownSet(id) {
    let s = ACCOUNT_KNOWN.get(id);
    if (!s) { s = new Set(); ACCOUNT_KNOWN.set(id, s); }
    return s;
}
function rememberChat(id, jid) {
    if (!id || !jid) return;
    const j = String(jid);
    if (!/@(s\.whatsapp\.net|lid|c\.us)$/.test(j)) return;
    const u = bareUser(j);
    if (!u) return;
    const s = knownSet(id);
    if (s.has(u)) { s.delete(u); s.add(u); return; } // al final: usado hace poco
    if (s.size >= KNOWN_MAX) { const first = s.values().next().value; s.delete(first); }
    s.add(u);
}
/** Grupos, canales, difusiones de estado: no son "chats nuevos". */
function isNonPrivate(jid) {
    return /@(g\.us|newsletter|broadcast)$/.test(String(jid || ''));
}

function bareUser(jid) {
    return String(jid || '').split('@')[0].split(':')[0];
}

/**
 * Baileys Esdeath · escudo de restricción. Escucha reachoutTimeLock (lo emite
 * la librería en messages-recv.js al recibir NotificationUserReachoutTimelockUpdate
 * y en socket.js fetchAccountReachoutTimelock) y bloquea los envíos mientras dure.
 */
export function attachTimelockGuard(sock, config = {}) {
    const state = { isActive: false, until: 0, enforcementType: undefined, since: 0, blocked: 0 };
    let endTimer = null;
    let recheckTimer = null;
    const logger = config.logger;
    const clearTimers = () => {
        if (endTimer) clearTimeout(endTimer);
        if (recheckTimer) clearTimeout(recheckTimer);
        endTimer = recheckTimer = null;
    };
    const meId = () => bareUser(sock.authState?.creds?.me?.id);
    const envMode = (typeof process !== 'undefined' && process.env && process.env.TIMELOCK_MODE) || '';
    const mode = String(config.timelockMode || envMode || 'light').toLowerCase() === 'full' ? 'full' : 'light';
    // Recordar con quién habla la cuenta (mensajes que llegan o salen).
    sock.ev.on('messages.upsert', (up) => {
        try {
            const id = meId();
            if (!id) return;
            for (const m of (up && up.messages) || []) {
                const k = m && m.key;
                if (!k) continue;
                rememberChat(id, k.remoteJid);
                if (k.remoteJidAlt) rememberChat(id, k.remoteJidAlt);
                if (k.senderPn) rememberChat(id, k.senderPn);
            }
        } catch { }
    });
    const lift = (why) => {
        try { const id = meId(); if (id) ACCOUNT_LOCKS.delete(id); } catch { }
        if (!state.isActive) return;
        const was = { ...state };
        state.isActive = false;
        state.until = 0;
        clearTimers();
        try { logger?.info?.({ blocked: was.blocked, why }, 'esdeath: restricción de WhatsApp terminada, envíos reanudados'); } catch { }
        if (why === 'expired') {
            // Aviso uniforme para quien escuche connection.update (el bot).
            try { sock.ev.emit('connection.update', { reachoutTimeLock: { isActive: false, enforcementType: was.enforcementType, esdeathExpired: true } }); } catch { }
        }
    };
    const scheduleRecheck = () => {
        if (recheckTimer || typeof sock.fetchAccountReachoutTimelock !== 'function') return;
        recheckTimer = setTimeout(() => {
            recheckTimer = null;
            if (!state.isActive) return;
            sock.fetchAccountReachoutTimelock().catch(() => {
                // sin respuesta: se intenta de nuevo más tarde (nunca en ráfaga)
                scheduleRecheck();
            });
        }, TIMELOCK_RECHECK_MS);
        recheckTimer.unref?.();
    };
    sock.ev.on('connection.update', (u) => {
        const t = u && u.reachoutTimeLock;
        if (!t || t.esdeathExpired) return;
        if (!t.isActive) { lift('lifted'); return; }
        const until = t.timeEnforcementEnds instanceof Date ? t.timeEnforcementEnds.getTime()
            : (t.timeEnforcementEnds ? new Date(t.timeEnforcementEnds).getTime() : 0);
        if (!state.isActive) { state.since = Date.now(); state.blocked = 0; }
        state.isActive = true;
        state.until = Number.isFinite(until) && until > 0 ? until : 0;
        state.enforcementType = t.enforcementType;
        try { const id = meId(); if (id) ACCOUNT_LOCKS.set(id, { until: state.until, enforcementType: state.enforcementType }); } catch { }
        clearTimers();
        if (state.until) {
            const ms = state.until - Date.now();
            if (ms <= 0) { lift('expired'); return; }
            // setTimeout admite hasta ~24,8 días; más allá se reprograma.
            const step = Math.min(ms + 1000, 2 ** 31 - 1);
            endTimer = setTimeout(function tick() {
                endTimer = null;
                if (!state.isActive) return;
                const left = state.until - Date.now();
                if (left <= 0) lift('expired');
                else { endTimer = setTimeout(tick, Math.min(left + 1000, 2 ** 31 - 1)); endTimer.unref?.(); }
            }, step);
            endTimer.unref?.();
        }
        else {
            scheduleRecheck();
        }
        try { logger?.warn?.({ until: state.until ? new Date(state.until).toISOString() : null, enforcementType: state.enforcementType }, 'esdeath: WhatsApp limitó la cuenta, envíos pausados'); } catch { }
    });
    sock.ev.on('connection.update', (u) => {
        if (u && u.connection === 'close') clearTimers();
        if (u && u.connection === 'open' && !state.isActive) {
            const id = meId();
            const saved = id && ACCOUNT_LOCKS.get(id);
            if (saved) {
                if (saved.until && saved.until <= Date.now()) { ACCOUNT_LOCKS.delete(id); return; }
                // Se vuelve a aplicar en el socket nuevo (y el bot también se entera).
                try {
                    sock.ev.emit('connection.update', { reachoutTimeLock: { isActive: true, timeEnforcementEnds: saved.until ? new Date(saved.until) : undefined, enforcementType: saved.enforcementType, esdeathRestored: true } });
                } catch { }
            }
        }
    });
    const isSelf = (jid) => {
        const me = sock.user || sock.authState?.creds?.me;
        if (!me || !jid) return false;
        const j = bareUser(jid);
        return !!j && (j === bareUser(me.id) || (me.lid && j === bareUser(me.lid)));
    };
    /** Lanza si la cuenta está limitada y el envío no está exento. */
    const check = (jid, options) => {
        if (!state.isActive) return;
        if (state.until && Date.now() >= state.until) { lift('expired'); return; }
        if (options && options.esdeathTimelockBypass) return;
        if (isSelf(jid)) return;
        if (mode === 'light') {
            if (isNonPrivate(jid)) return;
            const id = meId();
            const known = id && ACCOUNT_KNOWN.get(id);
            if (known && known.has(bareUser(jid))) return;
        }
        state.blocked++;
        const err = new Error(mode === 'light'
            ? 'WhatsApp limitó temporalmente esta cuenta: no puede escribir a chats nuevos hasta que se levante'
            : 'WhatsApp limitó temporalmente esta cuenta: envío pausado para no empeorar la restricción');
        err.code = TIMELOCK_CODE;
        err.timelockUntil = state.until || null;
        throw err;
    };
    /** Un envío que sí salió deja el chat como conocido. */
    const sent = (jid) => { try { rememberChat(meId(), jid); } catch { } };
    const status = () => ({
        mode,
        isActive: state.isActive && !(state.until && Date.now() >= state.until),
        until: state.until || null,
        enforcementType: state.enforcementType || null,
        since: state.since || null,
        blocked: state.blocked
    });
    return { check, status, sent };
}

/** Solo para pruebas. */
export function _resetAccountLocks() { ACCOUNT_LOCKS.clear(); ACCOUNT_KNOWN.clear(); }

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v) && !Buffer.isBuffer(v);
const OFFICIAL_KEYS = ['interactive', 'list', 'replyButtons', 'stickerPack', 'buttonsMessage', 'templateButtons'];
const hasOfficialKey = (c) => OFFICIAL_KEYS.some((k) => k in c);

export function isLegacyAlbum(c) {
    return isObj(c) && Array.isArray(c.album) && c.album.length > 0 && c.album.every((it) => isObj(it) && (it.image || it.video));
}
function isList(c) {
    return Array.isArray(c.sections) && c.sections.length > 0 && !hasOfficialKey(c) &&
        !('image' in c) && !('video' in c) && !('document' in c);
}
function convertList(c) {
    const sections = c.sections.map((s) => ({
        title: (s && s.title) || '',
        rows: ((s && s.rows) || []).map((r) => ({
            header: (r && r.header) || '',
            title: (r && r.title) || '',
            description: (r && r.description) || '',
            id: (r && (r.id || r.rowId)) || ''
        }))
    }));
    const interactive = {
        body: String(c.text != null ? c.text : c.caption != null ? c.caption : ''),
        nativeFlow: {
            buttons: [{ name: 'single_select', buttonParamsJson: JSON.stringify({ title: c.buttonText || 'Ver', sections }) }]
        }
    };
    if (c.footer) interactive.footer = String(c.footer);
    if (c.title) interactive.header = { title: String(c.title) };
    return withCommon(c, { interactive });
}
function isButtons(c) {
    return Array.isArray(c.buttons) && c.buttons.length > 0 && !hasOfficialKey(c) &&
        !('image' in c) && !('video' in c) && !('document' in c) &&
        c.buttons.every((b) => isObj(b) && (b.buttonId || b.id) && (b.text || b.buttonText));
}
function buttonLabel(b) {
    if (typeof b.text === 'string') return b.text;
    if (typeof b.buttonText === 'string') return b.buttonText;
    if (isObj(b.buttonText) && typeof b.buttonText.displayText === 'string') return b.buttonText.displayText;
    return '👉🏻';
}
function convertButtons(c) {
    const interactive = {
        body: String(c.text != null ? c.text : c.caption != null ? c.caption : ''),
        nativeFlow: {
            buttons: c.buttons.map((b) => ({
                name: 'quick_reply',
                buttonParamsJson: JSON.stringify({ display_text: buttonLabel(b), id: String(b.buttonId || b.id) })
            }))
        }
    };
    if (c.footer) interactive.footer = String(c.footer);
    if (c.title) interactive.header = { title: String(c.title) };
    return withCommon(c, { interactive });
}
function isInteractiveButtons(c) {
    return Array.isArray(c.interactiveButtons) && c.interactiveButtons.length > 0 && !hasOfficialKey(c) &&
        !('image' in c) && !('video' in c) && !('document' in c) &&
        c.interactiveButtons.every((b) => isObj(b) && typeof b.name === 'string');
}
function convertInteractiveButtons(c) {
    const interactive = {
        body: String(c.text != null ? c.text : c.caption != null ? c.caption : ''),
        nativeFlow: {
            buttons: c.interactiveButtons.map((b) => ({
                name: b.name,
                buttonParamsJson: typeof b.buttonParamsJson === 'string' ? b.buttonParamsJson : JSON.stringify(b.buttonParamsJson || {})
            }))
        }
    };
    if (c.footer) interactive.footer = String(c.footer);
    if (c.title) interactive.header = { title: String(c.title) };
    return withCommon(c, { interactive });
}
function isStickerPack(c) {
    return Array.isArray(c.stickers) && c.stickers.length > 0 && 'cover' in c && !('stickerPack' in c) &&
        !('sticker' in c) && !('image' in c);
}
function convertStickerPack(c) {
    const stickerPack = { name: c.name || 'Esdeath', publisher: c.publisher || 'Esdeath', cover: c.cover, stickers: c.stickers };
    if (c.description) stickerPack.description = c.description;
    return withCommon(c, { stickerPack });
}
function withCommon(src, out) {
    if (Array.isArray(src.mentions)) out.mentions = src.mentions;
    if (isObj(src.contextInfo)) out.contextInfo = src.contextInfo;
    return out;
}

/** Devuelve el contenido convertido, o el MISMO objeto si no hay que tocarlo. */
export function convertLegacyContent(content) {
    if (!isObj(content)) return content;
    try {
        if (isStickerPack(content)) return convertStickerPack(content);
        if (isInteractiveButtons(content)) return convertInteractiveButtons(content);
        if (isList(content)) return convertList(content);
        if (isButtons(content)) return convertButtons(content);
    }
    catch { /* ante la duda, sale tal cual */ }
    return content;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Álbum: contenedor + cada item en orden, con pausa SOLO entre items. */
export async function sendLegacyAlbum(send, jid, content, options, delayMs) {
    const items = content.album;
    const expectedImageCount = items.filter((it) => it.image).length;
    const expectedVideoCount = items.filter((it) => !it.image && it.video).length;
    const { delayMs: _d, ...opts } = options || {};
    const container = await send(jid, { album: { expectedImageCount, expectedVideoCount } }, opts);
    const parentKey = container && container.key;
    if (!parentKey) throw new Error('álbum: Baileys no devolvió la clave del contenedor');
    const childOpts = {};
    if (opts.ephemeralExpiration) childOpts.ephemeralExpiration = opts.ephemeralExpiration;
    for (let i = 0; i < items.length; i++) {
        if (i > 0 && delayMs > 0) await sleep(delayMs);
        await send(jid, { ...items[i], albumParentKey: parentKey }, childOpts);
    }
    return container;
}

export function applyEsdeathLayer(sock, config = {}) {
    if (!sock || typeof sock.sendMessage !== 'function' || sock[PATCHED]) return sock;
    const rawSend = sock.sendMessage;
    const hasEv = !!(sock.ev && typeof sock.ev.on === 'function');
    const guard = config.timelockGuard === false || !hasEv ? null : attachTimelockGuard(sock, config);
    // Cada envío real (también cada item de un álbum) pasa por el escudo.
    const inner = guard
        ? async (jid, content, options) => {
            guard.check(jid, options);
            if (options && 'esdeathTimelockBypass' in options) {
                const { esdeathTimelockBypass: _b, ...rest } = options;
                options = rest;
            }
            const r = await rawSend(jid, content, options);
            guard.sent(jid);
            return r;
        }
        : rawSend;
    if (guard) {
        sock.esdeathTimelock = () => guard.status();
        if (typeof sock.relayMessage === 'function') {
            const rawRelay = sock.relayMessage;
            sock.relayMessage = async (jid, message, opts) => {
                guard.check(jid, opts);
                const r = await rawRelay(jid, message, opts);
                guard.sent(jid);
                return r;
            };
        }
    }
    const baseDelay = Number.isFinite(config.albumItemDelayMs) ? Math.max(0, config.albumItemDelayMs) : ESDEATH_BAILEYS.albumItemDelayMs;
    sock.sendMessage = async (jid, content, options) => {
        if (isLegacyAlbum(content)) {
            const d = options && Number.isFinite(options.delayMs) ? Math.max(0, options.delayMs) : baseDelay;
            return sendLegacyAlbum(inner, jid, content, options, d);
        }
        return inner(jid, convertLegacyContent(content), options);
    };
    try {
        Object.defineProperty(sock, PATCHED, { value: true, enumerable: false });
    }
    catch {
        sock[PATCHED] = true;
    }
    return sock;
}
