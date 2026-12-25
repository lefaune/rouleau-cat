/** Every module except the morning ticket (which composes them, so it cannot be imported here). */
import agenda from './agenda.js';
import budget from './budget.js';
import album from './album.js';
import bujo from './bujo.js';
import games from './games.js';
import oracle from './oracle.js';
import photo from './photo.js';
import priorities from './priorities.js';
import qr from './qr.js';
import specimen from './specimen.js';
import weather from './weather.js';

export const PARTS = [bujo, qr, photo, oracle, games, weather, agenda, budget, priorities, album, specimen];
