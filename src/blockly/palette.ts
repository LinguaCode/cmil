/**
 * The blocks a page offers to add, as a menu names them: the palette of cmil/blocks in its groups, each block named as
 * its row reads in the program's language, for a menu that shows names and no pictures, like DevPulse's and
 * linguacode.otanim.com's add menu.
 */
import type * as BlocklyCore from 'blockly/core';

import {BLOCK, paletteOf, type BlockState, type Category} from '../blocks/index.ts';

type Blockly = typeof BlocklyCore;

//a place in a block's row nothing fills yet: a value not given, or an empty text
const GAP = '…';

/** A block of the palette with its name. */
export type PaletteBlock = {
  label: string;
  /** A value, which goes in another block's place, rather than a statement. */
  isValue: boolean;
  state: BlockState;
};

/** A group of the palette, in the palette's order. */
export type PaletteGroup = {
  category: Category;
  /** The group's name in the language, like “Loops”, for a menu's heading. */
  name: string;
  blocks: PaletteBlock[];
};

/**
 * A block as its rows read: their words, each value as its own block reads or a gap, and a text's code in braces as a
 * program writes it; without its + and - buttons, the rows that only add a part (`+ else`) and the blocks inside it.
 */
const labelOf = (Blockly: Blockly, block: BlocklyCore.Block): string => {
  const words: string[] = [];
  for (const input of block.inputList) {
    if (input.type === Blockly.inputs.inputTypes.STATEMENT) continue;
    const fields = input.fieldRow.filter(field => field.isVisible());
    if (fields[0] instanceof Blockly.FieldImage) continue;
    for (const field of fields) {
      if (field instanceof Blockly.FieldImage) continue;
      const text = field.getText().trim();
      words.push(text === '' ? GAP : text);
    }
    if (input.type === Blockly.inputs.inputTypes.VALUE) {
      const value = input.connection?.targetBlock();
      const label = value == null ? GAP : labelOf(Blockly, value);
      words.push(block.type === BLOCK.TEXT ? `{${label}}` : label);
    }
  }
  //brackets and commas sit against what they hold, as the program writes them
  return words
    .join(' ')
    .replace(/([([]) /gu, '$1')
    .replace(/ ([)\],])/gu, '$1');
};

/**
 * The palette in a language, each block with the name its row reads as, in a Blockly given the blocks in that language
 * (`defineBlocks`) first. The blocks are made to be read, in a workspace of their own that no one sees or listens to.
 */
export const blockPaletteOf = (Blockly: Blockly, language: string): PaletteGroup[] => {
  const workspace = new Blockly.Workspace();
  Blockly.Events.disable();
  try {
    return paletteOf(language).map(({category, name, blocks}) => ({
      category,
      name,
      blocks: blocks.map(state => {
        const block = Blockly.serialization.blocks.append(state, workspace, {recordUndo: false});
        return {isValue: block.outputConnection != null, label: labelOf(Blockly, block), state};
      })
    }));
  } finally {
    workspace.dispose();
    Blockly.Events.enable();
  }
};
