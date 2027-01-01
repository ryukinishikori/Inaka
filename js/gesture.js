// 指の うごきを、文では なく うごく 絵で 見せる
//   tap=おす time=あわせて おす mash=れんだ hold=おしつづける up・down・side=はらう pull=ひいて はなす
//   rub=こする spin=まわす alt=左右こうご pick=えらぶ walk=歩く look=見まわす
const HAND =
  '<svg viewBox="0 0 40 48"><path d="M15 25V7a4 4 0 0 1 8 0v13l9 2.500c3 1 4 3 3.500 6L33 41a6 6 0 0 1-6 5H18c-2 0-4-1-5.500-3L4 31c-1.500-2.500 1-5.500 4-4z"/></svg>';
const PAD = {
  tap: '<u class="bt"></u>',
  time: '<u class="br"><s></s></u>',
  mash: '<u class="bt"></u>',
  hold: '<u class="bt rg"></u>',
  up: '<u class="ar"></u>',
  down: '<u class="ar"></u>',
  side: '<u class="ar"></u>',
  pull: '<u class="ln"></u>',
  rub: '<u class="ln h"></u>',
  spin: '<u class="ci"></u>',
  alt: '<u class="bt a"></u><u class="bt b"></u>',
  pick: '<u class="pk"></u><u class="pk"></u><u class="pk"></u>',
  walk: '<u class="ci"></u>',
  look: '<u class="ln h"></u>'
};
export const ges = k => `<span class="ges g-${k}" aria-hidden="true">${PAD[k] || PAD.tap}<i>${HAND}</i></span>`;
