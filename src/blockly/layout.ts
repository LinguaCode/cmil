/**
 * A program's blocks laid out on a page's canvas, as Blockly's clean-up lays them out, and its comments with them.
 */
import type * as BlocklyCore from 'blockly/core';

type Blockly = typeof BlocklyCore;

/**
 * Lays out a canvas as Blockly's clean-up does, each stack at the canvas's start, one under the other, and then the
 * comments of the workspace, like those of a program's last lines, under the blocks the same way: Blockly's clean-up
 * leaves them where they are, over the blocks when they come from a program. One step of Blockly's undo, for a page's
 * Clean up too.
 */
export const cleanUpProgram = (Blockly: Blockly, canvas: BlocklyCore.WorkspaceSvg): void => {
  const group = Blockly.Events.getGroup();
  if (!group) Blockly.Events.setGroup(true);
  canvas.setResizesEnabled(false);
  try {
    canvas.cleanUp();
    const gap = canvas.getRenderer().getConstants().MIN_BLOCK_HEIGHT;
    let top = Math.max(0, ...canvas.getTopBlocks(false).map(block => block.getBoundingRectangle().bottom + gap));
    for (const comment of canvas.getTopComments(true)) {
      const bounds = comment.getBoundingRectangle();
      comment.moveBy(-bounds.left, top - bounds.top, ['cleanup']);
      top = comment.getBoundingRectangle().bottom + gap;
    }
  } finally {
    canvas.setResizesEnabled(true);
    Blockly.Events.setGroup(group);
  }
};
