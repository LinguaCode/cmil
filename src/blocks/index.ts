/**
 * The entry cmil/blocks: programs as Blockly blocks and blocks as programs, both ways, as data Blockly's serialization
 * loads and saves; it needs no Blockly. The entry cmil/blockly gives a page's Blockly the blocks themselves.
 */
export {blocksOf, type Blocks} from './read.ts';
export {codeOf, programStackOf, type Written} from './write.ts';
export {sameBlocks, sameStack} from './compare.ts';
export {CATEGORY_STYLES, paletteOf, type PaletteGroupState} from './palette.ts';
export {cheatsheetOf, type CheatsheetEntry, type CheatsheetGroup} from './cheatsheet.ts';
export {
  BLOCK,
  CATEGORIES,
  CATEGORY_OF,
  STATEMENTS,
  STYLES,
  type BlockState,
  type BlockType,
  type Category,
  type ExtraState,
  type WorkspaceCommentState,
  type WorkspaceState
} from './types.ts';
