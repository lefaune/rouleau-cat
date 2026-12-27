/** Every module except the morning ticket (which composes them, so it cannot be imported here). */
import agenda from './agenda.js';
import air from './air.js';
import album from './album.js';
import ciel from './ciel.js';
import courses from './courses.js';
import ephemeride from './ephemeride.js';
import fete from './fete.js';
import notes from './notes.js';
import oracle from './oracle.js';
import photo from './photo.js';
import qr from './qr.js';
import rebours from './rebours.js';
import regle from './regle.js';
import republicain from './republicain.js';
import saison from './saison.js';
import signature from './signature.js';
import tirage from './tirage.js';
import weather from './weather.js';

export const PARTS = [
  weather,
  air,
  agenda,
  ephemeride,
  fete,
  republicain,
  saison,
  rebours,
  courses,
  notes,
  ciel,
  regle,
  qr,
  photo,
  oracle,
  album,
  signature,
  tirage,
];
