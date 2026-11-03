/**
 * Blocks as a program: the statements of the program's stack of blocks written in CMIL's own form, with the first word
 * of each command, 4 spaces for each level and the comments of each block on the lines before it; the stacks apart
 * from it are written after it in comments, so nothing is lost. A program is written only when it reads back as the
 * same blocks.
 */
import {COMMAND} from '../constants/index.ts';
import {programOf} from '../program.ts';
import {quoteCode, wordsOf} from '../core/words.ts';
import {blocksOf} from './read.ts';
import {sameStack} from './compare.ts';
import {BLOCK, STATEMENTS, valueOfFieldText, type BlockState, type WorkspaceState} from './types.ts';
import type {ProgramError} from '../core/types.ts';

/**
 * Blocks written as a program, with the lines of the code each statement block is on; or the blocks with an empty
 * place, like an if without its condition, which can't be written yet; or blocks that wouldn't read back as they are,
 * like two blocks written as one line; or the error the program would have before it runs, like a return outside a
 * function.
 */
export type Written =
  {code: string; lines: Record<string, number[]>} | {incomplete: string[]} | {inexact: true} | {error: ProgramError};

const INDENT = '    ';

//the precedence of each operator, from the lowest; a value, a call or a list binds the strongest
const PRECEDENCE: Record<string, number> = {
  [COMMAND.OR]: 1,
  [COMMAND.AND]: 2,
  '==': 4,
  '!=': 4,
  '<': 5,
  '>': 5,
  '<=': 5,
  '>=': 5,
  [COMMAND.IN]: 5,
  '+': 6,
  '-': 6,
  '*': 7,
  '/': 7,
  '%': 7
};
const NOT = 3;
const SIGN = 8;
const VALUE = 10;

/** The program's stack of blocks: the one at the top of the workspace whose first block is a statement. */
export const programStackOf = (blocks: BlockState[]): BlockState | undefined =>
  blocks
    .filter(block => STATEMENTS.has(block.type))
    .sort((a, b) => (a.y ?? 0) - (b.y ?? 0) || (a.x ?? 0) - (b.x ?? 0))[0];

/** A number as a program writes it, never in the e notation of JavaScript. */
const numberText = (value: number): string => {
  const text = String(value);
  if (!/e/iu.test(text)) return text;
  return value.toFixed(20).replace(/\.?0+$/u, '');
};

class Lines {
  readonly lines: {text: string; block: string | null}[] = [];
  level = 0;

  add(text: string, block: string | null): void {
    this.lines.push({text: text ? INDENT.repeat(this.level) + text : '', block});
  }

  comment(text: string | undefined): void {
    if (!text) return;
    for (const line of text.split('\n')) this.add(line.trim() ? `# ${line.trimEnd()}` : '#', null);
  }
}

/** Writes the blocks of a workspace as a program in a language, if it reads back as the same blocks. */
export const codeOf = (state: WorkspaceState, language: string): Written => {
  const {first, main} = wordsOf(language);
  const word = (command: string) => first.get(command) ?? command;
  //the blocks of the program with an empty place; those apart from it are written in comments as they are
  const empty = new Set<string>();
  let complete = true;
  let program = true;
  const emptyAt = (block: BlockState) => {
    if (!program) return;
    complete = false;
    if (block.id) empty.add(block.id);
  };
  const blockOf = (owner: BlockState, input: string) => owner.inputs?.[input]?.block ?? owner.inputs?.[input]?.shadow;
  const fieldOf = (block: BlockState, name: string) => block.fields?.[name];
  //a name of a block, or an empty place when it has none
  const nameOf = (block: BlockState, field = 'NAME') => {
    const name = String(fieldOf(block, field) ?? '').trim();
    if (!name) emptyAt(block);
    return name;
  };

  //a value with its precedence, or null where an input is empty
  type Value = {text: string; precedence: number};
  const missing = (owner: BlockState): Value => {
    emptyAt(owner);
    return {text: '', precedence: VALUE};
  };
  const valueIn = (owner: BlockState, input: string): Value => {
    const block = blockOf(owner, input);
    return block ? value(block) : missing(owner);
  };
  const wrap = ({text, precedence}: Value, below: number) => (precedence < below ? `(${text})` : text);
  const list = (owner: BlockState, prefix: string, count: number) =>
    Array.from({length: count}, (_, index) => valueIn(owner, `${prefix}${index}`).text).join(', ');

  const value = (block: BlockState): Value => {
    const operand = (input: string) => valueIn(block, input);
    switch (block.type) {
      case BLOCK.NUMBER: {
        const number = Number(fieldOf(block, 'NUM'));
        return Number.isFinite(number) ? {text: numberText(number), precedence: VALUE} : missing(block);
      }
      case BLOCK.CONSTANT:
        return {text: word(String(fieldOf(block, 'CONSTANT'))), precedence: VALUE};
      case BLOCK.BOOLEAN:
        return {text: word(String(fieldOf(block, 'BOOL'))), precedence: VALUE};
      case BLOCK.TEXT: {
        const parts = block.extraState?.parts ?? ['text'];
        if (!parts.includes('code')) {
          return {text: quoteCode(valueOfFieldText(String(fieldOf(block, 'TEXT0') ?? '')), main), precedence: VALUE};
        }
        const [open, close] = main;
        const inside = parts.map((part, index) =>
          part === 'code'
            ? `{${valueIn(block, `CODE${index}`).text}}`
            : quoteCode(valueOfFieldText(String(fieldOf(block, `TEXT${index}`) ?? '')), main).slice(
                open.length,
                -close.length
              )
        );
        return {text: open + inside.join('') + close, precedence: VALUE};
      }
      case BLOCK.LIST:
        return {text: `[${list(block, 'ITEM', block.extraState?.items ?? 0)}]`, precedence: VALUE};
      case BLOCK.VARIABLE:
        return {text: nameOf(block), precedence: VALUE};
      case BLOCK.INDEX:
        return {text: `${wrap(operand('TARGET'), VALUE)}[${operand('INDEX').text}]`, precedence: VALUE};
      case BLOCK.INPUT:
        return {text: `${word(COMMAND.INPUT)}()`, precedence: VALUE};
      case BLOCK.MATH:
      case BLOCK.TEXT_FUNCTION:
        return {
          text: `${word(String(fieldOf(block, 'FUNCTION')))}(${list(block, 'ARG', block.extraState?.args ?? 0)})`,
          precedence: VALUE
        };
      case BLOCK.USER_CALL:
        return {text: `${nameOf(block)}(${list(block, 'ARG', block.extraState?.args ?? 0)})`, precedence: VALUE};
      case BLOCK.NOT:
        return {text: `${word(COMMAND.NOT)} ${wrap(operand('VALUE'), NOT)}`, precedence: NOT};
      case BLOCK.NEGATE: {
        const inner = operand('VALUE');
        //a sign before a sign, like -(-x), keeps its parentheses
        const sign = blockOf(block, 'VALUE')?.type === BLOCK.NEGATE;
        return {text: `${fieldOf(block, 'OP')}${sign ? `(${inner.text})` : wrap(inner, SIGN)}`, precedence: SIGN};
      }
      case BLOCK.ARITHMETIC:
      case BLOCK.COMPARE:
      case BLOCK.LOGIC:
      case BLOCK.IN: {
        const operator = block.type === BLOCK.IN ? COMMAND.IN : String(fieldOf(block, 'OP'));
        const precedence = PRECEDENCE[operator] ?? VALUE;
        const written = block.type === BLOCK.IN || block.type === BLOCK.LOGIC ? word(operator) : operator;
        //operators join from the left: the right side of the same precedence keeps its parentheses
        const left = wrap(operand('A'), precedence);
        const right = wrap(operand('B'), precedence + 1);
        return {text: `${left} ${written} ${right}`, precedence};
      }
    }
    emptyAt(block);
    return {text: '', precedence: VALUE};
  };

  const lines = new Lines();
  //the lines of each block of the program; the stacks apart from it are only comments
  const written = new Map<string, number[]>();
  const line = (block: BlockState, text: string) => {
    lines.add(text, block.id ?? null);
    if (program && block.id) written.set(block.id, [...(written.get(block.id) ?? []), lines.lines.length]);
  };
  const body = (owner: BlockState, input: string) => {
    lines.level++;
    stack(blockOf(owner, input));
    lines.level--;
  };

  const statement = (block: BlockState) => {
    const at = (input: string) => valueIn(block, input).text;
    lines.comment(block.icons?.comment?.text);
    switch (block.type) {
      case BLOCK.PRINT:
        return line(block, `${word(COMMAND.PRINT)}(${at('VALUE')})`);
      case BLOCK.ASSIGN:
        return line(block, `${nameOf(block)} = ${at('VALUE')}`);
      case BLOCK.SET_ITEM:
        return line(block, `${wrap(valueIn(block, 'TARGET'), VALUE)}[${at('INDEX')}] = ${at('VALUE')}`);
      case BLOCK.ADD:
      case BLOCK.REMOVE:
        return line(
          block,
          `${word(block.type === BLOCK.ADD ? COMMAND.ADD : COMMAND.REMOVE)}(${at('LIST')}, ${at('VALUE')})`
        );
      case BLOCK.CALL:
        return line(block, `${nameOf(block)}(${list(block, 'ARG', block.extraState?.args ?? 0)})`);
      case BLOCK.FUNCTION: {
        const count = block.extraState?.params ?? 0;
        const parameters = Array.from({length: count}, (_, index) => nameOf(block, `PARAM${index}`));
        line(block, `${word(COMMAND.FUNCTION)} ${nameOf(block)}(${parameters.join(', ')})`);
        return body(block, 'BODY');
      }
      case BLOCK.RETURN: {
        const returned = blockOf(block, 'VALUE');
        return line(block, returned ? `${word(COMMAND.RETURN)} ${value(returned).text}` : word(COMMAND.RETURN));
      }
      case BLOCK.IF: {
        line(block, `${word(COMMAND.IF)} ${at('IF0')}`);
        body(block, 'DO0');
        for (let index = 1; index <= (block.extraState?.elseIfs ?? 0); index++) {
          line(block, `${word(COMMAND.ELSE)} ${word(COMMAND.IF)} ${at(`IF${index}`)}`);
          body(block, `DO${index}`);
        }
        if (block.extraState?.else) {
          line(block, word(COMMAND.ELSE));
          body(block, 'ELSE');
        }
        return;
      }
      case BLOCK.WHILE:
        line(block, `${word(COMMAND.WHILE)} ${at('CONDITION')}`);
        return body(block, 'DO');
      case BLOCK.DO_WHILE:
        line(block, word(COMMAND.DO));
        body(block, 'DO');
        return line(block, `${word(COMMAND.WHILE)} ${at('CONDITION')}`);
      case BLOCK.REPEAT:
        line(block, `${word(COMMAND.REPEAT)} ${at('COUNT')} ${word(COMMAND.TIMES)}`);
        return body(block, 'DO');
      case BLOCK.FOR:
      case BLOCK.FOR_STEP: {
        const step = block.type === BLOCK.FOR_STEP ? ` ${word(COMMAND.STEP)} ${at('STEP')}` : '';
        line(
          block,
          `${word(COMMAND.FOR)} ${nameOf(block)} ${word(COMMAND.FROM)} ${at('FROM')} ${word(COMMAND.TO)} ${at('TO')}${step}`
        );
        return body(block, 'DO');
      }
      case BLOCK.FOR_EACH:
        line(block, `${word(COMMAND.FOR)} ${nameOf(block)} ${word(COMMAND.IN)} ${at('LIST')}`);
        return body(block, 'DO');
      case BLOCK.BREAK:
        return line(block, word(COMMAND.BREAK));
      case BLOCK.CONTINUE:
        return line(block, word(COMMAND.CONTINUE));
    }
    //a value where a statement goes can't be written
    emptyAt(block);
  };

  //a function is set apart from the lines around it by a blank line
  const stack = (block: BlockState | undefined) => {
    let previous: BlockState | undefined;
    for (let current = block; current; current = current.next?.block ?? current.next?.shadow) {
      const apart = current.type === BLOCK.FUNCTION || previous?.type === BLOCK.FUNCTION;
      if (previous && apart && lines.level === 0) lines.add('', null);
      statement(current);
      previous = current;
    }
  };

  const top = state.blocks?.blocks ?? [];
  const programStack = programStackOf(top);
  stack(programStack);
  program = false;

  //the other stacks, after the program in comments, each line as the program would have it
  const loose = top.filter(block => block !== programStack);
  const ending = state.workspaceComments?.map(({text}) => text).filter(Boolean) ?? [];
  if (lines.lines.length && (loose.length || ending.length)) lines.add('', null);
  for (const text of ending) lines.comment(text);
  for (const block of loose) {
    const before = lines.lines.length;
    if (STATEMENTS.has(block.type)) stack(block);
    else lines.add(value(block).text, block.id ?? null);
    lines.comment(
      lines.lines
        .splice(before)
        .map(({text}) => text)
        .join('\n')
    );
  }

  if (!complete) return {incomplete: [...empty]};
  while (lines.lines.length && !lines.lines[lines.lines.length - 1].text) lines.lines.pop();
  const code = lines.lines.map(({text}) => text).join('\n') + (lines.lines.length ? '\n' : '');

  //the check: the program reads back as the same blocks, and has no error before it runs
  const tree = programOf(code, language);
  if ('error' in tree) return {error: tree.error};
  const read = blocksOf(code, language);
  if ('error' in read) return {error: read.error};
  if (!sameStack(programStack, read.state.blocks?.blocks[0])) return {inexact: true};

  return {code, lines: Object.fromEntries(written)};
};
