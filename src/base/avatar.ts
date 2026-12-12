import { REST_TAIL_PATH } from './tail.ts';

export const hats = ['none', 'cap', 'beret', 'beanie', 'bucket', 'fedora'] as const;
export type Hat = (typeof hats)[number];

// Monkee Club silhouettes, with the fit of each preset fixed in head coordinates.
const headwear: Record<Hat, string> = {
  none: '',
  cap: `<g data-hat="" transform="translate(-1.274 -1.9203329139715484) scale(0.026)">
    <g data-hat-style="cap" data-hat-accessory="none" transform="rotate(0 49 46)">
      <path data-hat-part="visor" d="M67 39H88L97 45Q95 48 88 48H65Z" fill="#eda83e"/>
      <path data-hat-part="crown" d="M23 43V33Q23 19 43 19H59Q77 22 77 41L73 46H25Z" fill="#ffd358"/>
      <path data-hat-part="cap-panel" d="M51 19H59Q77 22 77 41H65Q65 23 51 19Z" fill="#eda83e"/>
      <rect data-hat-part="binding" x="23" y="41" width="52" height="6" rx="2" fill="#ffd358"/>
    </g>
  </g>`,
  beret: `<g data-hat="" transform="translate(-1.3 -1.9912325327644536) scale(0.026)">
    <g data-hat-style="beret" data-hat-accessory="none" transform="rotate(0 50 46)">
      <path data-hat-part="slouch" d="M21 43C5 40 4 25 24 18C45 11 81 13 87 27C93 40 75 43 58 45Z" fill="#ff756b"/>
      <path data-hat-part="fitted-opening" d="M25 39Q47 45 74 38L73 46Q48 51 27 46Z" fill="#de494c"/>
    </g>
  </g>`,
  beanie: `<g data-hat="" transform="translate(-1.3 -1.8634614159956486) scale(0.026)">
    <g data-hat-style="beanie" data-hat-accessory="none" transform="rotate(0 50 46)">
      <path data-hat-part="crown" d="M27 37V21Q27 7 42 5Q63 3 71 17L75 37Z" fill="#a787fa"/>
      <rect data-hat-part="rolled-cuff" x="22" y="34" width="56" height="14" rx="5" fill="#8056e7"/>
      <path data-hat-part="knit" d="M40 14H43V31H40ZM54 13H57V31H54Z" fill="#8056e7"/>
    </g>
  </g>`,
  bucket: `<g data-hat="" transform="translate(-0.9534203162780613 -1.6059675668954032) scale(0.019068406325561227)">
    <g data-hat-style="bucket" data-hat-accessory="none" transform="rotate(0 50 40)">
      <path data-hat-part="crown" d="M31 14Q50 10 69 14L78 39H22Z" fill="#5c98ff"/>
      <path data-hat-part="band" d="M24 30Q50 35 76 30L78 39Q50 44 22 39Z" fill="#325dd0"/>
      <path data-hat-part="sloping-brim" d="M22 38L11 51Q50 58 89 51L78 38Q50 44 22 38Z" fill="#5c98ff"/>
    </g>
  </g>`,
  fedora: `<g data-hat="" transform="translate(-1.3 -1.8676907216494842) scale(0.026)">
    <g data-hat-style="fedora" data-hat-accessory="none" transform="rotate(0 50 43)">
      <path data-hat-part="flat-brim" d="M9 42Q50 38 91 42L91 47Q50 51 9 47Z" fill="#f6e4ad"/>
      <path data-hat-part="pinched-crown" d="M25 43L30 8L44 13L56 6L70 9L75 43Z" fill="#f6e4ad"/>
      <path data-hat-part="ribbon" d="M26 32H74L75 43H25Z" fill="#a55937"/>
    </g>
  </g>`,
};

const ear = 'M0-.42A.42.42 0 1 1 0 .42A.42.42 0 1 1 0-.42ZM0-.265A.265.265 0 1 0 0 .265A.265.265 0 1 0 0-.265Z';

export function avatarMarkup(color: string, hat: Hat) {
  const fur = /^#[\da-f]{6}$/i.test(color) ? color : '#42d9bc';
  const [r, g, b] = [1, 3, 5].map(offset => parseInt(fur.slice(offset, offset + 2), 16));
  const ink = r * 0.2126 + g * 0.7152 + b * 0.0722 < 75 ? '#F4F7FB' : '#000000';
  const ears = [-1, 1].map(side =>
    `<g data-ear="" transform="translate(${side * 1.01} -.27)"><path d="${ear}" fill="${fur}" fill-rule="evenodd"/></g>`,
  ).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">
    <path data-tail="" d="${REST_TAIL_PATH}" fill="none" stroke="${fur}" stroke-width=".19" stroke-linecap="round"/>
    ${ears}
    <ellipse data-head="" rx=".98" ry="1.02" fill="${fur}"/>
    <g data-eyes="" fill="${ink}"><g data-eye-side="left"></g><g data-eye-side="right"></g></g>
    ${headwear[hat]}
  </svg>`;
}
