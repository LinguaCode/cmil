/**
 * CMIL's blocks for a page's Blockly (cmil/blockly), labelled with the words of a language, in the block styles of
 * Blockly's own themes: the blocks cmil/blocks reads programs into and writes programs from.
 */
import type * as BlocklyCore from 'blockly/core';

import {COMMAND} from '../constants/index.ts';
import {wordsOf} from '../core/words.ts';
import {FUNCTIONS} from '../core/values.ts';
import {
  ARITHMETIC_OPERATORS,
  BLOCK,
  CATEGORY_OF,
  COMPARE_OPERATORS,
  LOGIC_OPERATORS,
  MATH_FUNCTIONS,
  SIGNS,
  STYLES,
  TEXT_FUNCTIONS,
  type BlockType,
  type ExtraState
} from '../blocks/types.ts';

type Blockly = typeof BlocklyCore;
type Block = BlocklyCore.Block;
/** A block of CMIL, with what it keeps beyond its fields. */
type CmilBlock = Block & {
  cmil: ExtraState;
  //the function of a block of the language's functions, while its menu changes it
  cmilFunction?: string;
  cmilReshape?: (next: ExtraState, renamed?: Record<string, string>) => void;
};
//a block's shape, with the values of the fields it had before it changed
type Shape = (block: CmilBlock, values: Map<string, unknown>) => void;
type Definition = {
  init(this: CmilBlock): void;
  saveExtraState?(this: CmilBlock): ExtraState;
  loadExtraState?(this: CmilBlock, state: ExtraState): void;
};

//the buttons that add and take away a part of a block, like an item of a list: white, as Blockly's own icons are
const icon = (path: string) =>
  'data:image/svg+xml,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16"><path d="${path}" stroke="#fff" stroke-width="2.5" stroke-linecap="round" fill="none"/></svg>`
  );
const PLUS = icon('M8 3v10M3 8h10');
const MINUS = icon('M3 8h10');
const ICON_SIZE = 15;

//the first row of a block, which stays as it is while the rest of the block changes, with its name or its function
const HEAD = 'HEAD';

//the names a new parameter takes, the first that no other parameter and no word of the language has
const PARAMETERS = 'abcdefghjkmnpqrstuvwxyz'.split('');

/** What a page gives the blocks besides its Blockly. */
export type BlockOptions = {
  /**
   * The field of a text's words, made with the words it starts with: the page's own, like one that shows a long text in
   * rows rather than cut at 50 characters; Blockly's `FieldTextInput` without it. It holds the text as one line.
   */
  textField?: (value: string) => BlocklyCore.Field<string>;
};

//the language and the text field each Blockly has CMIL's blocks in
const defined = new WeakMap<object, {language: string; textField: BlockOptions['textField']}>();

/**
 * Gives Blockly the blocks of CMIL in a language, replacing those of another one, and again only when the language or
 * the text field changes: a page that changes the language of its program defines them again, then loads its workspace
 * again, since a block is labelled when it is made.
 *
 * @param Blockly - the page's Blockly, `import * as Blockly from 'blockly'` or `'blockly/core'`.
 * @param options - the page's own text field, the same function each time.
 */
export const defineBlocks = (Blockly: Blockly, language: string, options: BlockOptions = {}): void => {
  const before = defined.get(Blockly);
  if (before?.language === language && before.textField === options.textField) return;
  const {first, main, single} = wordsOf(language);
  const word = (command: string) => first.get(command) ?? command;
  const [open, close] = main;
  const choices = (values: readonly string[], label: (value: string) => string = word): [string, string][] =>
    values.map(value => [label(value), value]);

  const style = (block: Block, type: BlockType) => block.setStyle(STYLES[CATEGORY_OF[type]]);
  const statement = (block: Block) => {
    block.setPreviousStatement(true);
    block.setNextStatement(true);
  };
  const name = (value: string) => new Blockly.FieldTextInput(value);
  const words = options.textField ?? name;
  const head = (block: Block) => block.getInput(HEAD) ?? block.appendDummyInput(HEAD);
  const button = (image: string, alt: string, click: (block: CmilBlock) => void) =>
    new Blockly.FieldImage(image, ICON_SIZE, ICON_SIZE, alt, field => {
      const block = field.getSourceBlock() as CmilBlock | null;
      if (block && !block.isInFlyout && block.isEditable()) click(block);
    });

  /**
   * Makes the inputs of a block again for what it keeps, but its first row, with the blocks and the values of the
   * fields of the inputs that stay, under their new names where a part moved, like the else ifs after one taken away;
   * the blocks of the parts taken away stay on the workspace.
   */
  const rebuild = (block: CmilBlock, shape: Shape, renamed: Record<string, string> = {}) => {
    const children = new Map<string, Block>();
    const values = new Map<string, unknown>();
    for (const input of block.inputList.filter(({name}) => name !== HEAD)) {
      const child = input.connection?.targetBlock();
      if (child) children.set(renamed[input.name] ?? input.name, child);
      for (const field of input.fieldRow)
        if (field.name) values.set(renamed[field.name] ?? field.name, field.getValue());
      block.removeInput(input.name);
    }
    shape(block, values);
    for (const [inputName, child] of children) {
      const connection = block.getInput(inputName)?.connection;
      const own = child.outputConnection ?? child.previousConnection;
      if (connection && own && !own.isConnected()) connection.connect(own);
    }
    for (const [fieldName, value] of values) block.getField(fieldName)?.setValue(value);
  };

  /** A block whose parts change, like a list's items: its shape follows what it keeps, which it saves and loads. */
  const changing = (type: BlockType, kind: 'statement' | 'value', defaults: ExtraState, shape: Shape): Definition => ({
    init() {
      this.cmil = {...defaults};
      style(this, type);
      this.setInputsInline(true);
      if (kind === 'statement') statement(this);
      else this.setOutput(true);
      shape(this, new Map());
      //a change undone loads what the block kept before it
      this.cmilReshape = (next, renamed) => {
        const before = JSON.stringify(this.cmil);
        const after = JSON.stringify(next);
        if (before === after) return;
        const group = Blockly.Events.getGroup();
        if (!group) Blockly.Events.setGroup(true);
        this.cmil = {...next};
        rebuild(this, shape, renamed);
        Blockly.Events.fire(new Blockly.Events.BlockChange(this, 'mutation', null, before, after));
        if (!group) Blockly.Events.setGroup(false);
      };
    },
    saveExtraState() {
      return {...this.cmil};
    },
    loadExtraState(state) {
      this.cmil = {...defaults, ...state};
      rebuild(this, shape);
    }
  });

  const fixed = (type: BlockType, kind: 'statement' | 'value', shape: (block: Block) => void): Definition => ({
    init() {
      style(this, type);
      this.setInputsInline(true);
      if (kind === 'statement') statement(this);
      else this.setOutput(true);
      shape(this);
    }
  });

  //the values of a call, an item of a list or an argument, after a comma but the first
  const items = (block: CmilBlock, prefix: string, count: number) => {
    for (let index = 0; index < count; index++) {
      const input = block.appendValueInput(`${prefix}${index}`);
      if (index) input.appendField(',');
    }
  };
  //the end of a block of items, with its buttons to add one and take the last one away
  const end = (block: CmilBlock, text: string, key: 'items' | 'args' | 'params', min = 0, max = Infinity) => {
    block.removeInput('END', true);
    const input = block.appendDummyInput('END');
    if (text) input.appendField(text);
    const count = block.cmil[key] ?? 0;
    const change = (by: number) => (target: CmilBlock) =>
      target.cmilReshape?.({...target.cmil, [key]: (target.cmil[key] ?? 0) + by});
    if (count < max) input.appendField(button(PLUS, '+', change(1)));
    if (count > min) input.appendField(button(MINUS, '-', change(-1)));
  };
  const call = (block: CmilBlock, counts?: {min: number; max: number}) => {
    items(block, 'ARG', block.cmil.args ?? 0);
    end(block, ')', 'args', counts?.min, counts?.max);
  };
  const named = (block: CmilBlock) => {
    if (!block.getInput(HEAD)) head(block).appendField(name('f'), 'NAME').appendField('(');
    call(block);
  };

  /**
   * A block of the language's functions, which takes as many values as its function can: a function chosen that takes
   * fewer or more keeps the values it can, and the others stay on the workspace.
   */
  const builtIn = (type: BlockType, names: readonly string[]) => {
    const countsOf = (block: CmilBlock) => FUNCTIONS[block.cmilFunction ?? names[0]] ?? {min: 1, max: 1};
    const shape: Shape = block => {
      if (!block.getInput(HEAD)) {
        const menu = new Blockly.FieldDropdown(choices(names), function (this: BlocklyCore.FieldDropdown, value) {
          const owner = this.getSourceBlock() as CmilBlock | null;
          if (!owner || value === undefined || value === null) return value;
          owner.cmilFunction = value;
          const {min, max} = countsOf(owner);
          const count = owner.cmil.args ?? 0;
          const args = Math.min(Math.max(count, min), max);
          if (args !== count && !owner.isInFlyout) owner.cmilReshape?.({...owner.cmil, args});
          else end(owner, ')', 'args', min, max);
          return value;
        });
        head(block).appendField(menu, 'FUNCTION').appendField('(');
      }
      call(block, countsOf(block));
    };
    return changing(type, 'value', {args: 1}, shape);
  };

  const definitions: Record<BlockType, Definition> = {
    [BLOCK.PRINT]: fixed(BLOCK.PRINT, 'statement', block => {
      block.appendValueInput('VALUE').appendField(`${word(COMMAND.PRINT)} (`);
      block.appendDummyInput('END').appendField(')');
    }),
    [BLOCK.ASSIGN]: fixed(BLOCK.ASSIGN, 'statement', block => {
      block.appendValueInput('VALUE').appendField(name('x'), 'NAME').appendField('=');
    }),
    [BLOCK.SET_ITEM]: fixed(BLOCK.SET_ITEM, 'statement', block => {
      block.appendValueInput('TARGET');
      block.appendValueInput('INDEX').appendField('[');
      block.appendValueInput('VALUE').appendField('] =');
    }),
    [BLOCK.ADD]: fixed(BLOCK.ADD, 'statement', block => {
      block.appendValueInput('LIST').appendField(`${word(COMMAND.ADD)} (`);
      block.appendValueInput('VALUE').appendField(',');
      block.appendDummyInput('END').appendField(')');
    }),
    [BLOCK.REMOVE]: fixed(BLOCK.REMOVE, 'statement', block => {
      block.appendValueInput('LIST').appendField(`${word(COMMAND.REMOVE)} (`);
      block.appendValueInput('VALUE').appendField(',');
      block.appendDummyInput('END').appendField(')');
    }),
    [BLOCK.CALL]: changing(BLOCK.CALL, 'statement', {args: 0}, named),
    [BLOCK.FUNCTION]: changing(BLOCK.FUNCTION, 'statement', {params: 0}, (block, values) => {
      if (!block.getInput(HEAD))
        head(block).appendField(word(COMMAND.FUNCTION)).appendField(name('f'), 'NAME').appendField('(');
      const count = block.cmil.params ?? 0;
      const kept = (index: number) => values.get(`PARAM${index}`) as string | undefined;
      const taken = new Set(
        Array.from({length: count}, (_, index) => kept(index)?.toLowerCase()).filter(value => value !== undefined)
      );
      for (let index = 0; index < count; index++) {
        const input = block.appendDummyInput(`P${index}`);
        if (index) input.appendField(',');
        let parameter = kept(index);
        if (parameter === undefined) {
          parameter = PARAMETERS.find(letter => !taken.has(letter) && !single.has(letter)) ?? `p${index + 1}`;
          taken.add(parameter);
        }
        input.appendField(name(parameter), `PARAM${index}`);
      }
      end(block, ')', 'params');
      block.appendStatementInput('BODY');
    }),
    [BLOCK.RETURN]: fixed(BLOCK.RETURN, 'statement', block => {
      block.appendValueInput('VALUE').appendField(word(COMMAND.RETURN));
    }),
    [BLOCK.IF]: changing(BLOCK.IF, 'statement', {elseIfs: 0, else: false}, block => {
      const {elseIfs = 0} = block.cmil;
      block.appendValueInput('IF0').appendField(word(COMMAND.IF));
      block
        .appendDummyInput('MORE')
        .appendField(
          button(PLUS, '+', owner => owner.cmilReshape?.({...owner.cmil, elseIfs: (owner.cmil.elseIfs ?? 0) + 1}))
        );
      block.appendStatementInput('DO0');
      for (let index = 1; index <= elseIfs; index++) {
        block.appendValueInput(`IF${index}`).appendField(`${word(COMMAND.ELSE)} ${word(COMMAND.IF)}`);
        //an else if taken away: those after it move up, and its blocks stay on the workspace
        const less = button(MINUS, '-', owner => {
          const count = owner.cmil.elseIfs ?? 0;
          const renamed: Record<string, string> = {[`IF${index}`]: '', [`DO${index}`]: ''};
          for (let after = index + 1; after <= count; after++) {
            renamed[`IF${after}`] = `IF${after - 1}`;
            renamed[`DO${after}`] = `DO${after - 1}`;
          }
          owner.cmilReshape?.({...owner.cmil, elseIfs: count - 1}, renamed);
        });
        block.appendDummyInput(`LESS${index}`).appendField(less);
        block.appendStatementInput(`DO${index}`);
      }
      if (block.cmil.else) {
        block
          .appendDummyInput('ELSE_HEAD')
          .appendField(word(COMMAND.ELSE))
          .appendField(button(MINUS, '-', owner => owner.cmilReshape?.({...owner.cmil, else: false})));
        block.appendStatementInput('ELSE');
      } else {
        block
          .appendDummyInput('ADD_ELSE')
          .appendField(button(PLUS, '+', owner => owner.cmilReshape?.({...owner.cmil, else: true})))
          .appendField(word(COMMAND.ELSE));
      }
    }),
    [BLOCK.WHILE]: fixed(BLOCK.WHILE, 'statement', block => {
      block.appendValueInput('CONDITION').appendField(word(COMMAND.WHILE));
      block.appendStatementInput('DO');
    }),
    [BLOCK.DO_WHILE]: fixed(BLOCK.DO_WHILE, 'statement', block => {
      block.appendDummyInput('HEAD').appendField(word(COMMAND.DO));
      block.appendStatementInput('DO');
      block.appendValueInput('CONDITION').appendField(word(COMMAND.WHILE));
    }),
    [BLOCK.REPEAT]: fixed(BLOCK.REPEAT, 'statement', block => {
      block.appendValueInput('COUNT').appendField(word(COMMAND.REPEAT));
      block.appendDummyInput('TIMES').appendField(word(COMMAND.TIMES));
      block.appendStatementInput('DO');
    }),
    [BLOCK.FOR]: fixed(BLOCK.FOR, 'statement', block => {
      block
        .appendValueInput('FROM')
        .appendField(word(COMMAND.FOR))
        .appendField(name('i'), 'NAME')
        .appendField(word(COMMAND.FROM));
      block.appendValueInput('TO').appendField(word(COMMAND.TO));
      block.appendStatementInput('DO');
    }),
    [BLOCK.FOR_STEP]: fixed(BLOCK.FOR_STEP, 'statement', block => {
      block
        .appendValueInput('FROM')
        .appendField(word(COMMAND.FOR))
        .appendField(name('i'), 'NAME')
        .appendField(word(COMMAND.FROM));
      block.appendValueInput('TO').appendField(word(COMMAND.TO));
      block.appendValueInput('STEP').appendField(word(COMMAND.STEP));
      block.appendStatementInput('DO');
    }),
    [BLOCK.FOR_EACH]: fixed(BLOCK.FOR_EACH, 'statement', block => {
      block
        .appendValueInput('LIST')
        .appendField(word(COMMAND.FOR))
        .appendField(name('x'), 'NAME')
        .appendField(word(COMMAND.IN));
      block.appendStatementInput('DO');
    }),
    [BLOCK.BREAK]: fixed(BLOCK.BREAK, 'statement', block => {
      block.appendDummyInput('HEAD').appendField(word(COMMAND.BREAK));
    }),
    [BLOCK.CONTINUE]: fixed(BLOCK.CONTINUE, 'statement', block => {
      block.appendDummyInput('HEAD').appendField(word(COMMAND.CONTINUE));
    }),

    [BLOCK.NUMBER]: fixed(BLOCK.NUMBER, 'value', block => {
      block.appendDummyInput('HEAD').appendField(new Blockly.FieldNumber(0, 0), 'NUM');
    }),
    [BLOCK.CONSTANT]: fixed(BLOCK.CONSTANT, 'value', block => {
      block
        .appendDummyInput('HEAD')
        .appendField(new Blockly.FieldDropdown(choices([COMMAND.PI, COMMAND.E])), 'CONSTANT');
    }),
    [BLOCK.BOOLEAN]: fixed(BLOCK.BOOLEAN, 'value', block => {
      block
        .appendDummyInput('HEAD')
        .appendField(new Blockly.FieldDropdown(choices([COMMAND.TRUE, COMMAND.FALSE])), 'BOOL');
    }),
    [BLOCK.TEXT]: changing(BLOCK.TEXT, 'value', {parts: ['text']}, block => {
      const parts = block.cmil.parts ?? ['text'];
      if (!block.getInput(HEAD)) head(block).appendField(open);
      parts.forEach((part, index) => {
        if (part === 'code') block.appendValueInput(`CODE${index}`);
        else block.appendDummyInput(`T${index}`).appendField(words(''), `TEXT${index}`);
      });
      const input = block.appendDummyInput('END').appendField(close);
      //code with a text after it, and the last code taken away with the text after it
      const more = button(PLUS, '+', owner =>
        owner.cmilReshape?.({...owner.cmil, parts: [...(owner.cmil.parts ?? ['text']), 'code', 'text']})
      );
      input.appendField(more);
      const last = parts.lastIndexOf('code');
      if (last >= 0) {
        input.appendField(
          button(MINUS, '-', owner =>
            owner.cmilReshape?.({...owner.cmil, parts: (owner.cmil.parts ?? []).slice(0, last)})
          )
        );
      }
    }),
    [BLOCK.LIST]: changing(BLOCK.LIST, 'value', {items: 0}, block => {
      if (!block.getInput(HEAD)) head(block).appendField('[');
      items(block, 'ITEM', block.cmil.items ?? 0);
      end(block, ']', 'items');
    }),
    [BLOCK.VARIABLE]: fixed(BLOCK.VARIABLE, 'value', block => {
      block.appendDummyInput('HEAD').appendField(name('x'), 'NAME');
    }),
    [BLOCK.INDEX]: fixed(BLOCK.INDEX, 'value', block => {
      block.appendValueInput('TARGET');
      block.appendValueInput('INDEX').appendField('[');
      block.appendDummyInput('END').appendField(']');
    }),
    [BLOCK.INPUT]: fixed(BLOCK.INPUT, 'value', block => {
      block.appendDummyInput('HEAD').appendField(`${word(COMMAND.INPUT)} ( )`);
    }),
    [BLOCK.MATH]: builtIn(BLOCK.MATH, MATH_FUNCTIONS),
    [BLOCK.TEXT_FUNCTION]: builtIn(BLOCK.TEXT_FUNCTION, TEXT_FUNCTIONS),
    [BLOCK.USER_CALL]: changing(BLOCK.USER_CALL, 'value', {args: 0}, named),
    [BLOCK.ARITHMETIC]: fixed(BLOCK.ARITHMETIC, 'value', block => {
      block.appendValueInput('A');
      block.appendValueInput('B').appendField(new Blockly.FieldDropdown(choices(ARITHMETIC_OPERATORS, op => op)), 'OP');
    }),
    [BLOCK.NEGATE]: fixed(BLOCK.NEGATE, 'value', block => {
      block.appendValueInput('VALUE').appendField(new Blockly.FieldDropdown(choices(SIGNS, sign => sign)), 'OP');
    }),
    [BLOCK.COMPARE]: fixed(BLOCK.COMPARE, 'value', block => {
      block.appendValueInput('A');
      block.appendValueInput('B').appendField(new Blockly.FieldDropdown(choices(COMPARE_OPERATORS, op => op)), 'OP');
    }),
    [BLOCK.LOGIC]: fixed(BLOCK.LOGIC, 'value', block => {
      block.appendValueInput('A');
      block.appendValueInput('B').appendField(new Blockly.FieldDropdown(choices(LOGIC_OPERATORS)), 'OP');
    }),
    [BLOCK.NOT]: fixed(BLOCK.NOT, 'value', block => {
      block.appendValueInput('VALUE').appendField(word(COMMAND.NOT));
    }),
    [BLOCK.IN]: fixed(BLOCK.IN, 'value', block => {
      block.appendValueInput('A');
      block.appendValueInput('B').appendField(word(COMMAND.IN));
    })
  };

  for (const [type, definition] of Object.entries(definitions)) Blockly.Blocks[type] = definition;
  defined.set(Blockly, {language, textField: options.textField});
};
