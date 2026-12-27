/**
 * The composition of the morning ticket: an ordered list of sections, each one an instance of a module
 * with its own values. Pure functions (no DOM, no storage), so they can be tested with plain Node.
 *
 * Stored shape: { name, sections: [{ uid, module, values }] }.
 * `sections: null` means "not composed yet": the default list is used.
 */

let counter = 0;
export const newUid = () => `s${Date.now().toString(36)}${(counter++).toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`;

/** Today's ticket when nothing was ever stored. */
export const defaultSections = () => [
  { uid: newUid(), module: 'weather', values: {} },
  { uid: newUid(), module: 'agenda', values: {} },
  { uid: newUid(), module: 'signature', values: {} },
];

/**
 * The sections to use for stored `values`. Unknown modules are dropped; each instance gets the module's
 * current defaults under its own values (shallow merge, the stored value wins).
 * @param {object} values
 * @param {(id: string) => object|null} defaultsOf  defaults of a composable module, null if there is none
 */
export function sectionsOf(values, defaultsOf) {
  let list;
  if (Array.isArray(values.sections)) list = values.sections;
  else list = defaultSections();
  const seen = new Set();
  return list
    .filter((s) => {
      if (!s || !defaultsOf(s.module) || seen.has(s.module)) return false;
      seen.add(s.module);
      return true;
    })
    .map((s) => ({ uid: s.uid ?? newUid(), module: s.module, values: { ...defaultsOf(s.module), ...(s.values ?? {}) } }));
}

export const addSection = (sections, module, values) =>
  sections.some((s) => s.module === module) ? sections : [...sections, { uid: newUid(), module, values }];

export const removeSection = (sections, uid) => sections.filter((s) => s.uid !== uid);

/** Move the section `uid` so that it ends up at index `to` of the resulting list. */
export function moveSection(sections, uid, to) {
  const from = sections.findIndex((s) => s.uid === uid);
  if (from < 0) return sections;
  const next = [...sections];
  const [item] = next.splice(from, 1);
  next.splice(Math.max(0, Math.min(next.length, to)), 0, item);
  return next;
}
