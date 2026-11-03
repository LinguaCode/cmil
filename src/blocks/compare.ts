/**
 * Whether two sets of blocks are the same program: the same blocks with the same fields, values and comments, wherever
 * they are and whatever their ids; names compared in small letters, as CMIL compares them, and numbers as numbers.
 */
import {BLOCK, STATEMENTS, type BlockState, type WorkspaceState} from './types.ts';

const NAMES = /^(NAME|PARAM\d+)$/u;

//what a block keeps beyond its fields, with what a block without it has
const extraOf = (block: BlockState): unknown => {
  const extra = block.extraState ?? {};
  switch (block.type) {
    case BLOCK.TEXT:
      return extra.parts ?? ['text'];
    case BLOCK.LIST:
      return extra.items ?? 0;
    case BLOCK.FUNCTION:
      return extra.params ?? 0;
    case BLOCK.IF:
      return [extra.elseIfs ?? 0, extra.else ?? false];
    case BLOCK.CALL:
    case BLOCK.USER_CALL:
    case BLOCK.MATH:
    case BLOCK.TEXT_FUNCTION:
      return extra.args ?? 0;
    default:
      return null;
  }
};

//a comment as the program writes it: without the spaces after each line, and without empty lines after the last
const commentOf = (block: BlockState): string => {
  const lines = (block.icons?.comment?.text ?? '').split('\n').map(line => line.trimEnd());
  while (lines.length && !lines[lines.length - 1]) lines.pop();
  return lines.join('\n');
};

const fieldsOf = (block: BlockState): [string, string | number][] =>
  Object.entries(block.fields ?? {})
    .map(([name, value]): [string, string | number] => {
      if (NAMES.test(name)) return [name, String(value).trim().toLowerCase()];
      if (name === 'NUM') return [name, Number(value)];
      return [name, value];
    })
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));

/** A block and the blocks in it and under it, as a value two equal programs share. */
const canonical = (block: BlockState | undefined): unknown => {
  if (!block) return null;
  const inputs = Object.entries(block.inputs ?? {})
    .map(([name, input]): [string, unknown] => [name, canonical(input.block ?? input.shadow)])
    .filter(([, value]) => value !== null)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return {
    type: block.type,
    extra: extraOf(block),
    fields: fieldsOf(block),
    inputs,
    comment: commentOf(block),
    next: canonical(block.next?.block ?? block.next?.shadow)
  };
};

/** Whether two stacks of blocks, from their first block, are the same program. */
export const sameStack = (a: BlockState | undefined, b: BlockState | undefined): boolean =>
  JSON.stringify(canonical(a)) === JSON.stringify(canonical(b));

//the stacks of a workspace from the top, and its comments
const workspaceOf = (state: WorkspaceState) => {
  const blocks = [...(state.blocks?.blocks ?? [])].sort((a, b) => (a.y ?? 0) - (b.y ?? 0) || (a.x ?? 0) - (b.x ?? 0));
  const statements = blocks.filter(block => STATEMENTS.has(block.type));
  const others = blocks.filter(block => !STATEMENTS.has(block.type));
  return {
    stacks: [...statements, ...others].map(canonical),
    comments: (state.workspaceComments ?? []).map(({text}) => text.trimEnd()).filter(Boolean)
  };
};

/**
 * Whether two workspaces have the same blocks: the same program, the same stacks apart from it, and the same
 * comments of their own, wherever they are.
 */
export const sameBlocks = (a: WorkspaceState, b: WorkspaceState): boolean =>
  JSON.stringify(workspaceOf(a)) === JSON.stringify(workspaceOf(b));
