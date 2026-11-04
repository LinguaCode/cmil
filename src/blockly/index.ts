/**
 * The entry cmil/blockly: the blocks of CMIL programs for a page's Blockly, labelled with the words of a language, in
 * the block styles of Blockly's own themes; the blocks a page offers to add, as a menu names them; a program as a
 * page's text-and-blocks sync keeps it and its blocks the same; and a canvas laid out with its comments. It takes the page's Blockly, so a page has one copy of
 * it, the one its workspace uses; Blockly is an optional peer dependency, like CodeMirror for cmil/codemirror. The
 * blocks are the ones cmil/blocks reads programs into and writes programs from.
 */
export {defineBlocks, type BlockOptions} from './define.ts';
export {cleanUpProgram} from './layout.ts';
export {blockPaletteOf, type PaletteBlock, type PaletteGroup} from './palette.ts';
export {
  programBlocksOf,
  type ProgramBlocks,
  type ProgramBlocksOptions,
  type ProgramHeld,
  type ProgramLines,
  type ProgramWrite
} from './program.ts';
