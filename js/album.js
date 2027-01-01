// 絵日記の 絵を しまう場所（IndexedDB）。使えない ときは、その場かぎりで おぼえる
const pics = {};
let db = null;
const subs = [];
export const pic = id => pics[id] || '',
  onPics = f => subs.push(f),
  hasPic = id => !!pics[id];
export const openAlbum = () =>
  new Promise(ok => {
    const end = () => {
      ok();
      subs.forEach(f => f());
    };
    try {
      const r = indexedDB.open('natsu-album', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('pic');
      r.onerror = r.onblocked = end;
      r.onsuccess = () => {
        db = r.result;
        try {
          const c = db.transaction('pic').objectStore('pic').openCursor();
          c.onsuccess = () => {
            const k = c.result;
            if (!k) {
              end();
              return;
            }
            if (typeof k.value === 'string' && !pics[k.key]) pics[k.key] = k.value;
            k.continue();
          };
          c.onerror = end;
        } catch {
          end();
        }
      };
    } catch {
      end();
    }
  });
export function putPic(id, url) {
  pics[id] = url;
  try {
    db?.transaction('pic', 'readwrite').objectStore('pic').put(url, id);
  } catch {
    /* しまえなくても、いまは 見られる */
  }
  subs.forEach(f => f(id));
}
