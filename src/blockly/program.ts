/**
 * A program and its blocks kept the same, both editable, by the rule of docs/blocks.md, as a page's text-and-blocks sync
 * asks of a language (DevPulse's, `useDevPulseBlocklyTextSync`): the program is read into blocks when it changes, and the
 * blocks keep where they are while they are the program's; an edit of the blocks writes the whole program in CMIL's own
 * form, only when it reads back as the same blocks. The sync decides when each is done, never mid-drag or mid-typing.
 */
import type * as BlocklyCore from 'blockly/core';

import type {ProgramError} from '../core/types.ts';
import {
  blocksOf,
  codeOf,
  programStackOf,
  sameBlocks,
  type Blocks,
  type BlockState,
  type WorkspaceState
} from '../blocks/index.ts';
import {defineBlocks, type BlockOptions} from './define.ts';
import {cleanUpProgram} from './layout.ts';

type Blockly = typeof BlocklyCore;

/** The lines of the program each of its blocks is on, by the block's id on the canvas. */
export type ProgramLines = Record<string, number[]>;

/**
 * Why an edit of the blocks isn't written, which the canvas keeps until an edit is: a block has a place to fill
 * (`incomplete`), the blocks would read back as others (`unwritable`), or the program would have an error (`error`).
 */
export type ProgramHeld = 'incomplete' | 'unwritable' | 'error';

/** The canvas as a program: nothing when it is the program shown, the program it writes, or why it writes none. */
export type ProgramWrite = {text: string} | {held: ProgramHeld} | null;

export type ProgramBlocksOptions = {
  /** The program's language, whose words the blocks are labelled in. */
  language: string;
  /** The page's blocks (`defineBlocks`), the same options each time. */
  blocks?: BlockOptions;
  /** The warning of a block with a place to fill, in the page's language. */
  fillIn: string;
  /** The lines of the program's blocks, after each reading and each program written. */
  onLines: (lines: ProgramLines) => void;
  /** The error an edit's program would have, when it is held for it. */
  onError?: (error: ProgramError) => void;
};

/** A program as a text-and-blocks sync reads, shows and writes it. */
export type ProgramBlocks = {
  /** The program's blocks, or nothing while it has an error: the canvas keeps what it shows. */
  read: (code: string) => Blocks | null;
  /** Shows them in place of the canvas's; false when the canvas wouldn't write this program, so it only shows it. */
  load: (workspace: BlocklyCore.Workspace, shown: Blocks) => boolean;
  /** The canvas as a program, as against the program it shows. */
  write: (workspace: BlocklyCore.Workspace, code: string) => ProgramWrite;
};

//the mark of a block with a place to fill
const INCOMPLETE = 'cmil-incomplete';

//the language each canvas's blocks were made in: another one labels them again
const shownIn = new WeakMap<BlocklyCore.Workspace, string>();

//the ids the program's blocks have on the canvas, by those of the same blocks as read from the program
const pairIds = (read: BlockState | undefined, shown: BlockState | undefined, into: Map<string, string>): void => {
  if (!read || !shown) return;
  if (read.id && shown.id) into.set(read.id, shown.id);
  for (const [name, input] of Object.entries(read.inputs ?? {}))
    pairIds(input.block, shown.inputs?.[name]?.block, into);
  pairIds(read.next?.block, shown.next?.block, into);
};

/**
 * A program and its blocks kept the same in a page's Blockly, in a language: what the page's text-and-blocks sync reads,
 * shows and writes. A canvas that shows the same blocks keeps them where they are, so a program read back after an edit
 * moves nothing; its blocks are made again only for other blocks or another language. Each block with a place to fill
 * carries the page's warning while an edit is held for it.
 */
export const programBlocksOf = (Blockly: Blockly, options: ProgramBlocksOptions): ProgramBlocks => {
  const {language, blocks, fillIn, onLines, onError} = options;
  const save = (workspace: BlocklyCore.Workspace) => Blockly.serialization.workspaces.save(workspace) as WorkspaceState;
  //marks the blocks with a place to fill and unmarks the others, which changes nothing a program keeps
  const markIncomplete = (workspace: BlocklyCore.Workspace, ids: string[]): void => {
    const marked = new Set(ids);
    Blockly.Events.disable();
    try {
      for (const block of workspace.getAllBlocks(false))
        block.setWarningText(marked.has(block.id) ? fillIn : null, INCOMPLETE);
    } finally {
      Blockly.Events.enable();
    }
  };

  return {
    read: code => {
      const read = blocksOf(code, language);
      return 'error' in read ? null : read;
    },
    load: (workspace, shown) => {
      defineBlocks(Blockly, language, blocks);
      const kept = save(workspace);
      if (shownIn.get(workspace) === language && sameBlocks(kept, shown.state)) {
        const ids = new Map<string, string>();
        pairIds(programStackOf(shown.state.blocks?.blocks ?? []), programStackOf(kept.blocks?.blocks ?? []), ids);
        onLines(
          Object.fromEntries(
            Object.entries(shown.lines).flatMap(([id, at]) => (ids.has(id) ? [[ids.get(id)!, at]] : []))
          )
        );
      } else {
        //a page's canvas lays its blocks and comments out once, from its start; one without a page (a test's) has nothing
        //to lay out
        const canvas = workspace instanceof Blockly.WorkspaceSvg ? workspace : null;
        canvas?.setResizesEnabled(false);
        try {
          workspace.clear();
          Blockly.serialization.workspaces.load(shown.state, workspace, {recordUndo: false});
          if (canvas) cleanUpProgram(Blockly, canvas);
        } finally {
          canvas?.setResizesEnabled(true);
        }
        workspace.clearUndo();
        shownIn.set(workspace, language);
        onLines(shown.lines);
      }
      markIncomplete(workspace, []);
      return 'code' in codeOf(save(workspace), language);
    },
    write: (workspace, code) => {
      const state = save(workspace);
      const shown = blocksOf(code, language);
      const written = codeOf(state, language);
      markIncomplete(workspace, 'incomplete' in written ? written.incomplete : []);
      if (!('error' in shown) && sameBlocks(state, shown.state)) return null;
      if ('code' in written) {
        onLines(written.lines);
        //it ends at its last line, as the lessons' programs do
        return {text: written.code.replace(/\n$/u, '')};
      }
      if ('incomplete' in written) return {held: 'incomplete'};
      if ('inexact' in written) return {held: 'unwritable'};
      onError?.(written.error);
      return {held: 'error'};
    }
  };
};
