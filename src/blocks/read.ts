/**
 * A program as blocks: each statement a block, chained under the one before it, its values blocks in its inputs, and
 * its comments on the block of the line after them.
 */
import {COMMAND} from '../constants/index.ts';
import {programOf} from '../program.ts';
import {
  ARITHMETIC_OPERATORS,
  BLOCK,
  COMPARE_OPERATORS,
  MATH_FUNCTIONS,
  fieldTextOf,
  type BlockState,
  type WorkspaceState
} from './types.ts';
import type {Comment, Expression, ProgramError, Statement} from '../core/types.ts';

/**
 * A program as blocks: the workspace Blockly loads, and the lines of the program each statement block is on, like the
 * lines of an if and its else.
 */
export type Blocks = {state: WorkspaceState; lines: Record<string, number[]>};

//a statement block and the lines of the program it is on, the first being where its comments go before it
type Placed = {block: BlockState; lines: number[]};

/** Reads the blocks of a program, or the first error it has before it runs, like check(). */
export const blocksOf = (sourceCode: string, language: string): Blocks | {error: ProgramError} => {
  const tree = programOf(sourceCode, language);
  if ('error' in tree) return {error: tree.error};

  let count = 0;
  const id = () => `b${++count}`;
  const spelling = (name: string) => tree.names[name] ?? name;
  const placed: Placed[] = [];

  const value = (expression: Expression): BlockState => {
    const block = valueOf(expression);
    return {...block, id: id()};
  };
  const input = (expression: Expression | undefined) => (expression ? {block: value(expression)} : undefined);
  const args = (expressions: Expression[]) =>
    Object.fromEntries(expressions.map((expression, index) => [`ARG${index}`, {block: value(expression)}]));

  const valueOf = (expression: Expression): BlockState => {
    switch (expression.type) {
      case 'value':
        if (expression.constant) return {type: BLOCK.CONSTANT, fields: {CONSTANT: expression.constant}};
        if (typeof expression.value === 'number') return {type: BLOCK.NUMBER, fields: {NUM: expression.value}};
        if (typeof expression.value === 'boolean') {
          return {type: BLOCK.BOOLEAN, fields: {BOOL: expression.value ? COMMAND.TRUE : COMMAND.FALSE}};
        }
        return {type: BLOCK.TEXT, extraState: {parts: ['text']}, fields: {TEXT0: fieldTextOf(expression.value)}};
      case 'template': {
        const fields: Record<string, string> = {};
        const inputs: BlockState['inputs'] = {};
        expression.parts.forEach((part, index) => {
          if (typeof part === 'string') fields[`TEXT${index}`] = fieldTextOf(part);
          else inputs[`CODE${index}`] = {block: value(part)};
        });
        const parts = expression.parts.map(part => (typeof part === 'string' ? 'text' : 'code'));
        return {type: BLOCK.TEXT, extraState: {parts}, fields, inputs};
      }
      case 'list':
        return {
          type: BLOCK.LIST,
          extraState: {items: expression.items.length},
          inputs: Object.fromEntries(expression.items.map((item, index) => [`ITEM${index}`, {block: value(item)}]))
        };
      case 'variable':
        return {type: BLOCK.VARIABLE, fields: {NAME: spelling(expression.name)}};
      case 'index':
        return {
          type: BLOCK.INDEX,
          inputs: {TARGET: {block: value(expression.target)}, INDEX: {block: value(expression.index)}}
        };
      case 'input':
        return {type: BLOCK.INPUT};
      case 'call':
        return {
          type: MATH_FUNCTIONS.includes(expression.name) ? BLOCK.MATH : BLOCK.TEXT_FUNCTION,
          extraState: {args: expression.args.length},
          fields: {FUNCTION: expression.name},
          inputs: args(expression.args)
        };
      case 'userCall':
        return {
          type: BLOCK.USER_CALL,
          extraState: {args: expression.args.length},
          fields: {NAME: spelling(expression.name)},
          inputs: args(expression.args)
        };
      case 'unary':
        if (expression.operator === COMMAND.NOT)
          return {type: BLOCK.NOT, inputs: {VALUE: {block: value(expression.operand)}}};
        return {
          type: BLOCK.NEGATE,
          fields: {OP: expression.operator},
          inputs: {VALUE: {block: value(expression.operand)}}
        };
      case 'binary': {
        const inputs = {A: {block: value(expression.left)}, B: {block: value(expression.right)}};
        if (expression.operator === COMMAND.IN) return {type: BLOCK.IN, inputs};
        if (ARITHMETIC_OPERATORS.includes(expression.operator)) {
          return {type: BLOCK.ARITHMETIC, fields: {OP: expression.operator}, inputs};
        }
        if (COMPARE_OPERATORS.includes(expression.operator)) {
          return {type: BLOCK.COMPARE, fields: {OP: expression.operator}, inputs};
        }
        return {type: BLOCK.LOGIC, fields: {OP: expression.operator}, inputs};
      }
    }
  };

  //the blocks of statements chained one under the other, the first of them, or undefined for none
  const chain = (statements: Statement[]): BlockState | undefined => {
    const blocks = statements.map(statement);
    blocks.slice(0, -1).forEach((block, index) => (block.next = {block: blocks[index + 1]}));
    return blocks[0];
  };
  const body = (statements: Statement[]) => {
    const first = chain(statements);
    return first ? {block: first} : undefined;
  };
  //the inputs of a block, without the empty ones, like the body of a loop that has none
  const inputs = (all: Record<string, {block: BlockState} | undefined>) =>
    Object.fromEntries(Object.entries(all).filter(([, input]) => input)) as BlockState['inputs'];

  const statement = (node: Statement): BlockState => {
    const block: BlockState = {type: '', id: id()};
    const place = (lines: number[]) => placed.push({block, lines});
    switch (node.type) {
      case 'print':
        place([node.line]);
        return Object.assign(block, {type: BLOCK.PRINT, inputs: inputs({VALUE: input(node.expression)})});
      case 'assign':
        place([node.line]);
        return Object.assign(block, {
          type: BLOCK.ASSIGN,
          fields: {NAME: spelling(node.name)},
          inputs: inputs({VALUE: input(node.expression)})
        });
      case 'setItem':
        place([node.line]);
        return Object.assign(block, {
          type: BLOCK.SET_ITEM,
          inputs: inputs({TARGET: input(node.target), INDEX: input(node.index), VALUE: input(node.expression)})
        });
      case 'add':
      case 'remove':
        place([node.line]);
        return Object.assign(block, {
          type: node.type === 'add' ? BLOCK.ADD : BLOCK.REMOVE,
          inputs: inputs({LIST: input(node.target), VALUE: input(node.expression)})
        });
      case 'call':
        place([node.line]);
        return Object.assign(block, {
          type: BLOCK.CALL,
          extraState: {args: node.call.args.length},
          fields: {NAME: spelling(node.call.name)},
          inputs: args(node.call.args)
        });
      case 'function': {
        place([node.line]);
        const fields: Record<string, string> = {NAME: spelling(node.name)};
        node.parameters.forEach((parameter, index) => (fields[`PARAM${index}`] = spelling(parameter)));
        return Object.assign(block, {
          type: BLOCK.FUNCTION,
          extraState: {params: node.parameters.length},
          fields,
          inputs: inputs({BODY: body(node.body)})
        });
      }
      case 'return':
        place([node.line]);
        return Object.assign(block, {type: BLOCK.RETURN, inputs: inputs({VALUE: input(node.expression)})});
      case 'if': {
        place([...node.branches.map(({line}) => line), ...(node.elseLine ? [node.elseLine] : [])]);
        const all: Record<string, {block: BlockState} | undefined> = {};
        node.branches.forEach((branch, index) => {
          all[`IF${index}`] = input(branch.condition);
          all[`DO${index}`] = body(branch.body);
        });
        all.ELSE = body(node.elseBody);
        return Object.assign(block, {
          type: BLOCK.IF,
          extraState: {elseIfs: node.branches.length - 1, else: node.elseLine !== undefined},
          inputs: inputs(all)
        });
      }
      case 'while':
        place([node.line]);
        return Object.assign(block, {
          type: BLOCK.WHILE,
          inputs: inputs({CONDITION: input(node.condition), DO: body(node.body)})
        });
      case 'doWhile':
        place([node.doLine, node.line]);
        return Object.assign(block, {
          type: BLOCK.DO_WHILE,
          inputs: inputs({DO: body(node.body), CONDITION: input(node.condition)})
        });
      case 'repeat':
        place([node.line]);
        return Object.assign(block, {
          type: BLOCK.REPEAT,
          inputs: inputs({COUNT: input(node.count), DO: body(node.body)})
        });
      case 'for':
        place([node.line]);
        return Object.assign(block, {
          type: node.step ? BLOCK.FOR_STEP : BLOCK.FOR,
          fields: {NAME: spelling(node.name)},
          inputs: inputs({FROM: input(node.from), TO: input(node.to), STEP: input(node.step), DO: body(node.body)})
        });
      case 'forEach':
        place([node.line]);
        return Object.assign(block, {
          type: BLOCK.FOR_EACH,
          fields: {NAME: spelling(node.name)},
          inputs: inputs({LIST: input(node.expression), DO: body(node.body)})
        });
      case 'break':
      case 'continue':
        place([node.line]);
        return Object.assign(block, {type: node.type === 'break' ? BLOCK.BREAK : BLOCK.CONTINUE});
    }
  };

  const first = chain(tree.statements);
  const ending = attachComments(tree.comments, placed);
  const state: WorkspaceState = {blocks: {languageVersion: 0, blocks: first ? [first] : []}};
  if (ending.length) state.workspaceComments = [{id: 'c1', text: ending.join('\n')}];
  const lines = Object.fromEntries(placed.map(({block, lines}) => [block.id!, lines]));
  return {state, lines};
};

/** The text of a comment on a block: the comment without its # and the space after it. */
export const commentLineOf = (text: string): string => text.replace(/^# ?/u, '');

/**
 * Puts each comment on the block of the statement after it, and a comment after code on the block of its line;
 * gives the lines of the comments after the last statement, which go on the workspace.
 */
const attachComments = (comments: Comment[], placed: Placed[]): string[] => {
  const byFirstLine = [...placed].sort((a, b) => a.lines[0] - b.lines[0]);
  const texts = new Map<BlockState, string[]>();
  const add = (block: BlockState, text: string) => texts.set(block, [...(texts.get(block) ?? []), commentLineOf(text)]);
  const ending: string[] = [];

  for (const comment of comments) {
    if (comment.trailing) {
      const owner = placed.find(({lines}) => lines.includes(comment.line));
      if (owner) add(owner.block, comment.text);
      else ending.push(commentLineOf(comment.text));
      continue;
    }
    const next = byFirstLine.find(({lines}) => lines[0] > comment.line);
    if (next) add(next.block, comment.text);
    else ending.push(commentLineOf(comment.text));
  }

  for (const [block, lines] of texts) block.icons = {comment: {text: lines.join('\n')}};
  return ending;
};
