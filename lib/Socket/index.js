import { DEFAULT_CONNECTION_CONFIG } from '../Defaults/index.js';
import { makeCommunitiesSocket } from './communities.js';
import { applyEsdeathLayer } from '../Esdeath/index.js';
// export the last socket layer
const makeWASocket = (config) => {
    const newConfig = {
        ...DEFAULT_CONNECTION_CONFIG,
        ...config
    };
    const sock = makeCommunitiesSocket(newConfig);
    // the socket layers copy each other with `...sock`, which turns getters into the
    // value they had when the socket was created; define the live ones on the final object
    const { creds } = sock.authState;
    // Baileys Esdeath · atajos de mensajes (álbum como lista, botones, listas, packs)
    // y pausa solo entre items de álbum. Ver lib/Esdeath/index.js.
    applyEsdeathLayer(sock, newConfig);
    return Object.defineProperties(sock, {
        user: {
            get: () => creds.me,
            enumerable: true,
            configurable: true
        },
        status: {
            get: sock.getStatus,
            enumerable: true,
            configurable: true
        }
    });
};
export default makeWASocket;
