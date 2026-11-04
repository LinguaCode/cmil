/**
 * The cheatsheet: each block of the palette as a program writes it and what it does, in a language, group by group, for
 * a list beside a course's lessons. An entry is a block of the palette, or the commands of its menu it stands for: one
 * entry for each, or one for a family, like the trigonometric functions. Its line is the block as a program writes it,
 * with … in each empty place, and what it does is a few words of the language's translation.
 */
import {CHEATSHEET, COMMAND, type CheatsheetId} from '../constants/index.ts';
import {FUNCTIONS} from '../core/values.ts';
import translations from '../translations/index.ts';
import {paletteOf} from './palette.ts';
import {BLOCK, type BlockState, type BlockType, type Category} from './types.ts';
import {lineOf} from './write.ts';

/** An entry of the cheatsheet: the line a program writes, and what it does. */
export type CheatsheetEntry = {
  id: CheatsheetId;
  syntax: string;
  gloss: string;
};

/** A group of the cheatsheet, as the palette's groups are, with its name in the language. */
export type CheatsheetGroup = {
  category: Category;
  name: string;
  entries: CheatsheetEntry[];
};

/** The block of the palette an entry is: the palette's first block of a type, or a later one; and the choices of its menu. */
type Source = {type: BlockType; nth?: number; field?: string; values?: readonly string[]};

const math = (...values: string[]): Source => ({type: BLOCK.MATH, field: 'FUNCTION', values});
const textFunction = (value: string): Source => ({type: BLOCK.TEXT_FUNCTION, field: 'FUNCTION', values: [value]});

/** The block of each entry; a test keeps every block of the palette in one. */
export const SOURCES: Record<CheatsheetId, Source> = {
  if: {type: BLOCK.IF},
  ifElse: {type: BLOCK.IF, nth: 1},
  compare: {type: BLOCK.COMPARE, field: 'OP', values: ['==', '!=', '<', '>', '<=', '>=']},
  and: {type: BLOCK.LOGIC, field: 'OP', values: [COMMAND.AND]},
  or: {type: BLOCK.LOGIC, field: 'OP', values: [COMMAND.OR]},
  not: {type: BLOCK.NOT},
  boolean: {type: BLOCK.BOOLEAN, field: 'BOOL', values: [COMMAND.TRUE, COMMAND.FALSE]},
  in: {type: BLOCK.IN},
  repeat: {type: BLOCK.REPEAT},
  while: {type: BLOCK.WHILE},
  doWhile: {type: BLOCK.DO_WHILE},
  for: {type: BLOCK.FOR},
  forStep: {type: BLOCK.FOR_STEP},
  forIn: {type: BLOCK.FOR_EACH},
  break: {type: BLOCK.BREAK},
  continue: {type: BLOCK.CONTINUE},
  arithmetic: {type: BLOCK.ARITHMETIC, field: 'OP', values: ['+', '-', '*', '/']},
  remainder: {type: BLOCK.ARITHMETIC, field: 'OP', values: ['%']},
  negate: {type: BLOCK.NEGATE},
  pi: {type: BLOCK.CONSTANT, field: 'CONSTANT', values: [COMMAND.PI]},
  e: {type: BLOCK.CONSTANT, field: 'CONSTANT', values: [COMMAND.E]},
  pow: math(COMMAND.POW),
  sqr: math(COMMAND.SQR),
  sqrt: math(COMMAND.SQRT),
  round: math(COMMAND.ROUND),
  floor: math(COMMAND.FLOOR),
  ceil: math(COMMAND.CEIL),
  abs: math(COMMAND.ABS),
  random: {type: BLOCK.MATH, nth: 1},
  trig: math(COMMAND.SIN, COMMAND.COS, COMMAND.TAN, COMMAND.COT),
  arc: math(COMMAND.ARCSIN, COMMAND.ARCCOS, COMMAND.ARCTAN, COMMAND.ARCCOT),
  log: math(COMMAND.LOG),
  lnLg: math(COMMAND.LN, COMMAND.LG),
  print: {type: BLOCK.PRINT},
  text: {type: BLOCK.TEXT},
  template: {type: BLOCK.TEXT, nth: 1},
  input: {type: BLOCK.INPUT},
  length: textFunction(COMMAND.LENGTH),
  upper: textFunction(COMMAND.UPPER),
  lower: textFunction(COMMAND.LOWER),
  toNumber: textFunction(COMMAND.NUMBER),
  toText: textFunction(COMMAND.TEXT),
  split: textFunction(COMMAND.SPLIT),
  join: textFunction(COMMAND.JOIN),
  list: {type: BLOCK.LIST},
  index: {type: BLOCK.INDEX},
  setItem: {type: BLOCK.SET_ITEM},
  add: {type: BLOCK.ADD},
  remove: {type: BLOCK.REMOVE},
  assign: {type: BLOCK.ASSIGN},
  variable: {type: BLOCK.VARIABLE},
  function: {type: BLOCK.FUNCTION},
  return: {type: BLOCK.RETURN},
  call: {type: BLOCK.CALL}
};

/** A block with one choice of its menu, taking as many values as that function can, as the block does when it's chosen. */
const choose = (block: BlockState, field: string, value: string): BlockState => {
  const chosen: BlockState = {...block, fields: {...block.fields, [field]: value}};
  const counts = block.type === BLOCK.MATH || block.type === BLOCK.TEXT_FUNCTION ? FUNCTIONS[value] : undefined;
  if (!counts) return chosen;
  const args = Math.min(Math.max(block.extraState?.args ?? 0, counts.min), counts.max);
  return {...chosen, extraState: {...block.extraState, args}};
};

/**
 * The line of an entry: its block's line, or a family's in one: the operators side by side (`… + - * / …`), the functions
 * named before what they all take (`sin, cos, tan, cot (…)`), or the values one after another (`true, false`).
 */
const syntaxOf = (block: BlockState, {field, values}: Source, language: string): string => {
  if (!field || !values) return lineOf(block, language);
  const lines = values.map(value => lineOf(choose(block, field, value), language));
  if (lines.length === 1) return lines[0];
  if (field === 'OP') return lines[0].replace(` ${values[0]} `, ` ${values.join(' ')} `);
  const tail = lines[0].slice(lines[0].indexOf('('));
  if (lines[0].includes('(') && lines.every(line => line.endsWith(tail))) {
    return `${lines.map(line => line.slice(0, -tail.length)).join(', ')} ${tail}`;
  }
  return lines.join(', ');
};

/** The cheatsheet in a language, in the palette's groups and order. */
export const cheatsheetOf = (language: string): CheatsheetGroup[] => {
  const palette = paletteOf(language);
  const {cheatsheet} = translations[language];
  const groups = palette.map(({category, name}) => ({category, name, entries: [] as CheatsheetEntry[]}));
  for (const id of CHEATSHEET) {
    const source = SOURCES[id];
    const at = palette.flatMap(({blocks}, group) =>
      blocks.filter(({type}) => type === source.type).map(block => ({block, group}))
    );
    const found = at[source.nth ?? 0];
    if (!found) throw new Error(`the palette has no block for the cheatsheet's ${id}`);
    groups[found.group].entries.push({id, syntax: syntaxOf(found.block, source, language), gloss: cheatsheet[id]});
  }
  return groups.filter(({entries}) => entries.length);
};
