/**
 * The blocks a page offers to add, group by group, each as Blockly loads it: a toolbox's block, or a block of a menu.
 */
import {COMMAND} from '../constants/index.ts';
import {wordsOf} from '../core/words.ts';
import translations from '../translations/index.ts';
import {BLOCK, type BlockState, type Category} from './types.ts';

/** The block style of Blockly's themes for the category of each group, like loop_category. */
export const CATEGORY_STYLES: Record<Category, string> = {
  logic: 'logic_category',
  loops: 'loop_category',
  math: 'math_category',
  text: 'text_category',
  lists: 'list_category',
  variables: 'variable_category',
  functions: 'procedure_category'
};

//the names a new block gives, in order: the first that isn't a word of the language, like i, which is "and" in Polish
const NAMES = ['x', 'n', 'i', 'k', 'a', 'item', 'value', 'f', 'g'];

const number = (value: number): BlockState => ({type: BLOCK.NUMBER, fields: {NUM: value}});
const text = (value = ''): BlockState => ({type: BLOCK.TEXT, extraState: {parts: ['text']}, fields: {TEXT0: value}});

/** A group of the palette: its category, its name in the language, like “Loops”, and its blocks. */
export type PaletteGroupState = {category: Category; name: string; blocks: BlockState[]};

/** The groups of blocks a page offers to add, in a language, named in it, whose blocks' names don't take its words. */
export const paletteOf = (language: string): PaletteGroupState[] => {
  const {categories} = translations[language];
  const {single} = wordsOf(language);
  const free = NAMES.filter(name => !single.has(name));
  const [name, counter = name, item = counter, func = item] = free;
  const variable = (): BlockState => ({type: BLOCK.VARIABLE, fields: {NAME: name}});

  const groups: Omit<PaletteGroupState, 'name'>[] = [
    {
      category: 'logic',
      blocks: [
        {type: BLOCK.IF, extraState: {elseIfs: 0, else: false}},
        {type: BLOCK.IF, extraState: {elseIfs: 0, else: true}},
        {type: BLOCK.COMPARE, fields: {OP: '=='}},
        {type: BLOCK.LOGIC, fields: {OP: COMMAND.AND}},
        {type: BLOCK.NOT},
        {type: BLOCK.BOOLEAN, fields: {BOOL: COMMAND.TRUE}},
        {type: BLOCK.IN}
      ]
    },
    {
      category: 'loops',
      blocks: [
        {type: BLOCK.REPEAT, inputs: {COUNT: {block: number(10)}}},
        {type: BLOCK.WHILE},
        {type: BLOCK.DO_WHILE},
        {type: BLOCK.FOR, fields: {NAME: counter}, inputs: {FROM: {block: number(1)}, TO: {block: number(10)}}},
        {
          type: BLOCK.FOR_STEP,
          fields: {NAME: counter},
          inputs: {FROM: {block: number(1)}, TO: {block: number(10)}, STEP: {block: number(2)}}
        },
        {type: BLOCK.FOR_EACH, fields: {NAME: item}},
        {type: BLOCK.BREAK},
        {type: BLOCK.CONTINUE}
      ]
    },
    {
      category: 'math',
      blocks: [
        number(0),
        {type: BLOCK.ARITHMETIC, fields: {OP: '+'}},
        {type: BLOCK.NEGATE, fields: {OP: '-'}},
        {type: BLOCK.CONSTANT, fields: {CONSTANT: COMMAND.PI}},
        {type: BLOCK.MATH, extraState: {args: 1}, fields: {FUNCTION: COMMAND.SQRT}},
        {
          type: BLOCK.MATH,
          extraState: {args: 1},
          fields: {FUNCTION: COMMAND.RANDOM},
          inputs: {ARG0: {block: number(6)}}
        }
      ]
    },
    {
      category: 'text',
      blocks: [
        {type: BLOCK.PRINT, inputs: {VALUE: {block: text()}}},
        text(),
        {type: BLOCK.TEXT, extraState: {parts: ['text', 'code', 'text']}, fields: {TEXT0: '', TEXT2: ''}},
        {type: BLOCK.INPUT},
        {type: BLOCK.TEXT_FUNCTION, extraState: {args: 1}, fields: {FUNCTION: COMMAND.LENGTH}}
      ]
    },
    {
      category: 'lists',
      blocks: [
        {type: BLOCK.LIST, extraState: {items: 0}},
        {type: BLOCK.INDEX, inputs: {TARGET: {block: variable()}, INDEX: {block: number(1)}}},
        {type: BLOCK.SET_ITEM, inputs: {TARGET: {block: variable()}, INDEX: {block: number(1)}}},
        {type: BLOCK.ADD, inputs: {LIST: {block: variable()}}},
        {type: BLOCK.REMOVE, inputs: {LIST: {block: variable()}}}
      ]
    },
    {
      category: 'variables',
      blocks: [{type: BLOCK.ASSIGN, fields: {NAME: name}, inputs: {VALUE: {block: number(0)}}}, variable()]
    },
    {
      category: 'functions',
      blocks: [
        {type: BLOCK.FUNCTION, extraState: {params: 0}, fields: {NAME: func}},
        {type: BLOCK.RETURN},
        {type: BLOCK.CALL, extraState: {args: 0}, fields: {NAME: func}},
        {type: BLOCK.USER_CALL, extraState: {args: 0}, fields: {NAME: func}}
      ]
    }
  ];
  return groups.map(({category, blocks}) => ({category, name: categories[category], blocks}));
};
