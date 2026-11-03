/**
 * The blocks of CMIL programs, as Blockly saves a workspace: the type of each block, its fields, its inputs and the
 * blocks under it, which Blockly's serialization loads as they are (`Blockly.serialization.workspaces.load`).
 */
import {COMMAND} from '../constants/index.ts';

/** A block as Blockly saves it; what CMIL doesn't use, like its place or whether it is collapsed, is kept as it is. */
export type BlockState = {
  type: string;
  id?: string;
  x?: number;
  y?: number;
  extraState?: ExtraState;
  fields?: Record<string, string | number>;
  inputs?: Record<string, {block?: BlockState; shadow?: BlockState}>;
  next?: {block?: BlockState; shadow?: BlockState};
  icons?: {comment?: {text: string; [key: string]: unknown}; [key: string]: unknown};
  [key: string]: unknown;
};

/** A comment of the workspace itself, which no block has: the comments after the last line of a program. */
export type WorkspaceCommentState = {text: string; id?: string; x?: number; y?: number; [key: string]: unknown};

/** A workspace as Blockly saves it; CMIL reads its blocks and its comments. */
export type WorkspaceState = {
  blocks?: {languageVersion: number; blocks: BlockState[]};
  workspaceComments?: WorkspaceCommentState[];
  [key: string]: unknown;
};

/**
 * What a block keeps beyond its fields: the count of the items of a list, of the arguments of a call and of the
 * parameters of a function, the else ifs and the else of an if, and the parts of a text, its texts and its code.
 */
export type ExtraState = {
  items?: number;
  args?: number;
  params?: number;
  elseIfs?: number;
  else?: boolean;
  parts?: ('text' | 'code')[];
};

/** The type of each block. */
export const BLOCK = {
  //statements
  PRINT: 'cmil_print',
  ASSIGN: 'cmil_assign',
  SET_ITEM: 'cmil_set_item',
  ADD: 'cmil_add',
  REMOVE: 'cmil_remove',
  CALL: 'cmil_call',
  FUNCTION: 'cmil_function',
  RETURN: 'cmil_return',
  IF: 'cmil_if',
  WHILE: 'cmil_while',
  DO_WHILE: 'cmil_do_while',
  REPEAT: 'cmil_repeat',
  FOR: 'cmil_for',
  FOR_STEP: 'cmil_for_step',
  FOR_EACH: 'cmil_for_each',
  BREAK: 'cmil_break',
  CONTINUE: 'cmil_continue',

  //values
  NUMBER: 'cmil_number',
  CONSTANT: 'cmil_constant',
  BOOLEAN: 'cmil_boolean',
  TEXT: 'cmil_text',
  LIST: 'cmil_list',
  VARIABLE: 'cmil_variable',
  INDEX: 'cmil_index',
  INPUT: 'cmil_input',
  MATH: 'cmil_math',
  TEXT_FUNCTION: 'cmil_text_function',
  USER_CALL: 'cmil_user_call',
  ARITHMETIC: 'cmil_arithmetic',
  NEGATE: 'cmil_negate',
  COMPARE: 'cmil_compare',
  LOGIC: 'cmil_logic',
  NOT: 'cmil_not',
  IN: 'cmil_in'
} as const;

export type BlockType = (typeof BLOCK)[keyof typeof BLOCK];

/** The blocks that are statements, one per line of a program; every other block is a value. */
export const STATEMENTS: ReadonlySet<string> = new Set([
  BLOCK.PRINT,
  BLOCK.ASSIGN,
  BLOCK.SET_ITEM,
  BLOCK.ADD,
  BLOCK.REMOVE,
  BLOCK.CALL,
  BLOCK.FUNCTION,
  BLOCK.RETURN,
  BLOCK.IF,
  BLOCK.WHILE,
  BLOCK.DO_WHILE,
  BLOCK.REPEAT,
  BLOCK.FOR,
  BLOCK.FOR_STEP,
  BLOCK.FOR_EACH,
  BLOCK.BREAK,
  BLOCK.CONTINUE
]);

/** The functions of the language that give a number, each a choice of the math block. */
export const MATH_FUNCTIONS: readonly string[] = [
  COMMAND.POW,
  COMMAND.SQR,
  COMMAND.SQRT,
  COMMAND.ROUND,
  COMMAND.FLOOR,
  COMMAND.CEIL,
  COMMAND.ABS,
  COMMAND.RANDOM,
  COMMAND.SIN,
  COMMAND.COS,
  COMMAND.TAN,
  COMMAND.COT,
  COMMAND.ARCSIN,
  COMMAND.ARCCOS,
  COMMAND.ARCTAN,
  COMMAND.ARCCOT,
  COMMAND.LOG,
  COMMAND.LN,
  COMMAND.LG
];

/** The functions of texts and lists, each a choice of the text function block. */
export const TEXT_FUNCTIONS: readonly string[] = [
  COMMAND.LENGTH,
  COMMAND.UPPER,
  COMMAND.LOWER,
  COMMAND.NUMBER,
  COMMAND.TEXT,
  COMMAND.SPLIT,
  COMMAND.JOIN
];

/** The operators of each operator block. */
export const ARITHMETIC_OPERATORS: readonly string[] = ['+', '-', '*', '/', '%'];
export const COMPARE_OPERATORS: readonly string[] = ['==', '!=', '<', '>', '<=', '>='];
export const LOGIC_OPERATORS: readonly string[] = [COMMAND.AND, COMMAND.OR];
export const SIGNS: readonly string[] = ['-', '+'];

/**
 * The groups of blocks, as Blockly's own themes color them: each block has the block style of its group, like
 * loop_blocks, and a page names the groups in its own language.
 */
export const CATEGORIES = ['logic', 'loops', 'math', 'text', 'lists', 'variables', 'functions'] as const;

export type Category = (typeof CATEGORIES)[number];

/** The block style of Blockly's themes for each group. */
export const STYLES: Record<Category, string> = {
  logic: 'logic_blocks',
  loops: 'loop_blocks',
  math: 'math_blocks',
  text: 'text_blocks',
  lists: 'list_blocks',
  variables: 'variable_blocks',
  functions: 'procedure_blocks'
};

/** The group of each block. */
export const CATEGORY_OF: Record<BlockType, Category> = {
  [BLOCK.PRINT]: 'text',
  [BLOCK.ASSIGN]: 'variables',
  [BLOCK.SET_ITEM]: 'lists',
  [BLOCK.ADD]: 'lists',
  [BLOCK.REMOVE]: 'lists',
  [BLOCK.CALL]: 'functions',
  [BLOCK.FUNCTION]: 'functions',
  [BLOCK.RETURN]: 'functions',
  [BLOCK.IF]: 'logic',
  [BLOCK.WHILE]: 'loops',
  [BLOCK.DO_WHILE]: 'loops',
  [BLOCK.REPEAT]: 'loops',
  [BLOCK.FOR]: 'loops',
  [BLOCK.FOR_STEP]: 'loops',
  [BLOCK.FOR_EACH]: 'loops',
  [BLOCK.BREAK]: 'loops',
  [BLOCK.CONTINUE]: 'loops',
  [BLOCK.NUMBER]: 'math',
  [BLOCK.CONSTANT]: 'math',
  [BLOCK.BOOLEAN]: 'logic',
  [BLOCK.TEXT]: 'text',
  [BLOCK.LIST]: 'lists',
  [BLOCK.VARIABLE]: 'variables',
  [BLOCK.INDEX]: 'lists',
  [BLOCK.INPUT]: 'text',
  [BLOCK.MATH]: 'math',
  [BLOCK.TEXT_FUNCTION]: 'text',
  [BLOCK.USER_CALL]: 'functions',
  [BLOCK.ARITHMETIC]: 'math',
  [BLOCK.NEGATE]: 'math',
  [BLOCK.COMPARE]: 'logic',
  [BLOCK.LOGIC]: 'logic',
  [BLOCK.NOT]: 'logic',
  [BLOCK.IN]: 'logic'
};

/** The text of a field of a text: \ and the escapes a text reads, \n and \t, as written, so it fits on one line. */
export const fieldTextOf = (value: string): string =>
  value.replaceAll('\\', '\\\\').replaceAll('\n', '\\n').replaceAll('\t', '\\t');

/** The value of a field of a text, as fieldTextOf() writes it. */
export const valueOfFieldText = (text: string): string =>
  text.replace(/\\(.)/gsu, (_whole, symbol: string) => (symbol === 'n' ? '\n' : symbol === 't' ? '\t' : symbol));
