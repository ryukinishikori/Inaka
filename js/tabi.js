// 町の外の 場所を ぜんぶ よみこむ。ならびが そのまま 置き場所の じゅん（js/basho.js）
import { BASHO } from './basho.js';
import './hama.js';
// 絵日記の ヒントの 行き先（町の がわの 入り口）
const at = k => () => BASHO[k]?.gate?.slice(0, 2) || null;
export const FAR_FUN = { hama: at('hama'), megasan: at('hama'), okan: at('hama'), todai: at('hama') };
