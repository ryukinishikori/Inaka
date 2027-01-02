// 町の外の 場所を ぜんぶ よみこむ。ならびが そのまま 置き場所の じゅん（js/basho.js）
import { BASHO } from './basho.js';
import './hama.js';
import './kyojin.js';
import './yuen.js';
import './chitei.js';
import './kumo.js';
import './ginga.js';
// 絵日記の ページ → 行き先（町の がわの 入り口）
const PAGES = {
  hama: 'okan todai',
  kyojin: 'tenohira kyokan kabutobi',
  yuen: 'taisyoku mokuba kanran panda baito',
  chitei: 'honecut denkyu shinrei',
  kumo: 'tenki yagi rikon tobiori',
  ginga: 'papa meishi tikyu'
};
export const FAR_FUN = {};
for (const k in BASHO)
  for (const f of [k, ...(PAGES[k] || '').split(' ')]) if (f) FAR_FUN[f] = () => BASHO[k].gate?.slice(0, 2) || null;
