import type { KeyStroke } from "./types.js";

/** Modifier flags of macOS `CGEventFlags`. */
const CONTROL = 0x40000;
const SHIFT = 0x20000;
const OPTION = 0x80000;
const COMMAND = 0x100000;

export interface ShortcutKey {
  /** macOS virtual key code. */
  code: number;
  /** The modifier flag of the key. It is 0 for a key that is not a modifier. */
  flag: number;
}

/** The keys of a shortcut. Modifiers come first. */
export type Chord = readonly ShortcutKey[];

const modifier = (code: number, flag: number): ShortcutKey => ({ code, flag });
const plain = (code: number): ShortcutKey => ({ code, flag: 0 });

const KEYS: Readonly<Record<string, ShortcutKey>> = {
  ctrl: modifier(59, CONTROL),
  ctrl_left: modifier(59, CONTROL),
  ctrl_right: modifier(62, CONTROL),
  shift: modifier(56, SHIFT),
  shift_left: modifier(56, SHIFT),
  shift_right: modifier(60, SHIFT),
  option: modifier(58, OPTION),
  option_left: modifier(58, OPTION),
  option_right: modifier(61, OPTION),
  command: modifier(55, COMMAND),
  command_left: modifier(55, COMMAND),
  command_right: modifier(54, COMMAND),
  space: plain(49),
  return: plain(36),
  enter: plain(36),
  tab: plain(48),
  escape: plain(53),
  a: plain(0),
  b: plain(11),
  c: plain(8),
  d: plain(2),
  e: plain(14),
  f: plain(3),
  g: plain(5),
  h: plain(4),
  i: plain(34),
  j: plain(38),
  k: plain(40),
  l: plain(37),
  m: plain(46),
  n: plain(45),
  o: plain(31),
  p: plain(35),
  q: plain(12),
  r: plain(15),
  s: plain(1),
  t: plain(17),
  u: plain(32),
  v: plain(9),
  w: plain(13),
  x: plain(7),
  y: plain(16),
  z: plain(6),
  "0": plain(29),
  "1": plain(18),
  "2": plain(19),
  "3": plain(20),
  "4": plain(21),
  "5": plain(23),
  "6": plain(22),
  "7": plain(26),
  "8": plain(28),
  "9": plain(25),
};

export const ENTER_KEY: ShortcutKey = plain(36);

function lookup(name: string): ShortcutKey {
  const key = Object.hasOwn(KEYS, name) ? KEYS[name] : undefined;
  if (key === undefined) throw new Error(`The shortcut has an unknown key: "${name}".`);
  return key;
}

/** Read a shortcut such as `ctrl_left+space`. Throw an Error when a key name is not known. */
export function parseShortcut(text: string): Chord {
  const keys = text.split("+").map((name) => lookup(name.trim().toLowerCase()));
  return [...keys.filter((key) => key.flag !== 0), ...keys.filter((key) => key.flag === 0)];
}

function flagsOf(keys: Chord): number {
  return keys.reduce((flags, key) => flags | key.flag, 0);
}

/** Key-down events. Each event has the flags of the keys that are down at that time. */
export function pressStrokes(chord: Chord): KeyStroke[] {
  return chord.map((key, index) => ({
    code: key.code,
    down: true,
    flags: flagsOf(chord.slice(0, index + 1)),
  }));
}

/** Key-up events in reverse order. Each event has the flags of the keys that stay down. */
export function releaseStrokes(chord: Chord): KeyStroke[] {
  return chord
    .map((key, index) => ({ code: key.code, down: false, flags: flagsOf(chord.slice(0, index)) }))
    .reverse();
}

/** Key-down events, then key-up events. */
export function tapStrokes(chord: Chord): KeyStroke[] {
  return [...pressStrokes(chord), ...releaseStrokes(chord)];
}
