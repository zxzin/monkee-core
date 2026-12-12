// Each syllable has its own attack, length, stress and pitch. Silence between
// phrases leaves the horn raised, with the whiskers and sound lines at rest.
type Syllable = [start: number, length: number, stress: number, pitch: number];
const chatter: Syllable[] = [
  [0, .27, .72, -.18], [.27, .22, .5, .32], [.50, .36, .94, .68],
  [1.06, .26, .72, .5], [1.31, .21, .45, .12], [1.53, .4, .86, -.46],
  [2.33, .18, .56, -.44], [2.50, .26, .77, -.07], [2.77, .29, .64, .36],
  [3.08, .45, 1, .85], [3.68, .32, .77, -.54],
];
const call: Syllable[] = [[.33, .23, .82, -.42], [.58, .19, .66, .24], [.88, .51, 1, .83]];

export function phrase(time: number, emphatic: boolean) {
  const at = emphatic ? time : time % 4.36;
  for (const [start, length, stress, pitch] of emphatic ? call : chatter) {
    const u = (at - start) / length;
    if (u < 0) break;
    if (u < 1) return {
      level: stress * Math.sin(Math.PI * u ** .72) ** .72,
      pitch: pitch + .14 * Math.sin(2 * Math.PI * u),
    };
  }
  return { level: 0, pitch: 0 };
}
