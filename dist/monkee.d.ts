export type MonkeeState =
  | 'idle'
  | 'listening'
  | 'thinking'
  | 'speaking'
  | 'working'
  | 'success'
  | 'error'
  | 'sleeping';
export type MonkeeExpression =
  | 'auto'
  | 'neutral'
  | 'smile'
  | 'wink'
  | 'suspect'
  | 'focus'
  | 'surprise'
  | 'squeeze'
  | 'love'
  | 'star'
  | 'sad'
  | 'sleep'
  | 'dizzy';
export type MonkeeAction =
  | 'emphasize'
  | 'wink'
  | 'wave'
  | 'jump'
  | 'nod'
  | 'pet'
  | 'tap'
  | 'ear'
  | 'wake'
  | 'tug'
  | 'hat'
  | 'dizzy';
export type MonkeeReaction = {
  type: MonkeeAction | 'tailstart' | 'tailend' | 'tail';
  side?: -1 | 1;
  state: MonkeeState;
};
export interface MonkeeCharacter extends HTMLElement {
  state: MonkeeState;
  expression: MonkeeExpression;
  mustache: boolean;
  megaphone: boolean;
  hat: 'cap' | 'none' | 'beret' | 'beanie' | 'bucket' | 'fedora';
  color: string;
  size: number;
  follow: 'local' | 'page' | 'none';
  temperament: 'curious' | 'careful' | 'playful';
  readonly paused: boolean;
  play(name: MonkeeAction, side?: -1 | 1): boolean;
  stopAction(): void;
  lookAt(x: number, y: number): void;
  lookAt(x: null): void;
  setLevel(value: number | null): void;
  setPitch(value: number | null): void;
  pause(): void;
  resume(): void;
}
declare global {
  interface HTMLElementTagNameMap {
    'monkee-character': MonkeeCharacter;
  }
  interface HTMLElementEventMap {
    'monkee-react': CustomEvent<MonkeeReaction>;
    'monkee-change': CustomEvent<{ state: MonkeeState }>;
  }
}
