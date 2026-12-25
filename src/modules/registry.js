/** Every module except the morning ticket (which composes them, so it cannot be imported here). */
import agenda from './agenda.js';
import album from './album.js';
import bujo from './bujo.js';
import creature from './creature.js';
import oracle from './oracle.js';
import photo from './photo.js';
import planche from './planche.js';
import qr from './qr.js';
import signature from './signature.js';
import tableau from './tableau.js';
import tirage from './tirage.js';
import weather from './weather.js';

export const PARTS = [weather, agenda, bujo, qr, photo, oracle, album, tableau, creature, planche, signature, tirage];
