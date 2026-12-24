// All 27 announcements with what the speech models caught of each: public/explore/index.json, made by scripts/explore-data.mjs.
let data = null;
export const explore = () => data ??= fetch('/explore/index.json').then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).catch(e => { data = null; throw e; });
