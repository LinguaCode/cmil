/**
 * The blocks of CMIL for Blockly (src/blockly/): every program of the specification, in every language, loads into a
 * Blockly workspace as its blocks, and the workspace saves the same blocks; a block's buttons change its parts.
 */
import assert from 'node:assert';
import {describe, it} from 'node:test';
import BlocklyModule from 'blockly/core';
import type * as BlocklyCore from 'blockly/core';

import {languages, translate} from '../src/index.ts';
import {BLOCK, blocksOf, codeOf, paletteOf, type WorkspaceState} from '../src/blocks/index.ts';
import {defineBlocks} from '../src/blockly/index.ts';
import {SUCCESSES} from './collection/programs.ts';

//Blockly for Node is a CommonJS module, whose names an import of all of it doesn't see
const Blockly = BlocklyModule as unknown as typeof BlocklyCore;

//a workspace with the blocks of a program, and what it saves
const load = (state: WorkspaceState) => {
  const workspace = new Blockly.Workspace();
  Blockly.serialization.workspaces.load(state, workspace);
  return workspace;
};
const save = (workspace: BlocklyCore.Workspace) => Blockly.serialization.workspaces.save(workspace) as WorkspaceState;
const written = (state: WorkspaceState, language = 'en') => {
  const result = codeOf(state, language);
  assert.ok('code' in result, JSON.stringify(result));
  return result.code;
};
const blocks = (code: string, language = 'en') => {
  const result = blocksOf(code, language);
  assert.ok(!('error' in result), JSON.stringify(result));
  return result.state;
};
//presses the button of a block, the + or the - after its inputs or one of its parts
const press = (block: BlocklyCore.Block, input: string, alt: '+' | '-') => {
  const field = block
    .getInput(input)
    ?.fieldRow.find(field => field instanceof Blockly.FieldImage && field.getText() === alt);
  assert.ok(field, `${block.type} ${input} ${alt}`);
  (field as unknown as {showEditor_(): void}).showEditor_();
};
const top = (workspace: BlocklyCore.Workspace) => workspace.getTopBlocks(true)[0];

describe('blockly', () => {
  describe('every program of the specification', () => {
    for (const language of languages) {
      it(`loads as its blocks, which save as the same program in ${language}`, () => {
        defineBlocks(Blockly, language);
        for (const spec of SUCCESSES) {
          const code = spec.language === language ? spec.code! : translate(spec.code!, spec.language, language);
          const state = blocks(code, language);
          const workspace = load(state);
          assert.strictEqual(written(save(workspace), language), written(state, language), `${spec.path}\n${code}`);
          workspace.dispose();
        }
      });
    }
  });

  it('labels blocks with the first words of the language', () => {
    defineBlocks(Blockly, 'hy-AM');
    const workspace = load(blocks('կրկնել 2 անգամ\n    արտածել(1)', 'hy-AM'));
    assert.deepStrictEqual(
      top(workspace)
        .inputList.flatMap(input => input.fieldRow.map(field => field.getText()))
        .filter(Boolean),
      ['կրկնել', 'անգամ']
    );
    workspace.dispose();
  });

  it('loads every block of the palette', () => {
    for (const language of languages) {
      defineBlocks(Blockly, language);
      const workspace = new Blockly.Workspace();
      for (const {blocks: palette} of paletteOf(language)) {
        for (const block of palette) Blockly.serialization.blocks.append(block, workspace);
      }
      assert.strictEqual(workspace.getTopBlocks().length, paletteOf(language).flatMap(({blocks}) => blocks).length);
      workspace.dispose();
    }
  });

  describe('a block whose parts change', () => {
    it('adds an item to a list and takes the last one away, keeping the others', () => {
      defineBlocks(Blockly, 'en');
      const workspace = load(blocks('print([1, 2])'));
      const list = top(workspace).getInputTargetBlock('VALUE')!;
      press(list, 'END', '+');
      assert.deepStrictEqual(codeOf(save(workspace), 'en'), {incomplete: [list.id]});
      press(list, 'END', '-');
      press(list, 'END', '-');
      //the item taken away stays on the workspace, after the program in a comment
      assert.strictEqual(written(save(workspace)), 'print([1])\n\n# 2\n');
      assert.strictEqual(workspace.getTopBlocks().length, 2);
      workspace.dispose();
    });

    it('takes an else if away, with the ones after it moving up', () => {
      defineBlocks(Blockly, 'en');
      const workspace = load(
        blocks(
          'x = 1\nif x == 1\n    print(1)\nelse if x == 2\n    print(2)\nelse if x == 3\n    print(3)\nelse\n    print(4)'
        )
      );
      const branch = top(workspace).getNextBlock()!;
      press(branch, 'LESS1', '-');
      press(branch, 'ELSE_HEAD', '-');
      assert.strictEqual(
        written(save(workspace)).split('\n# ')[0],
        'x = 1\nif x == 1\n    print(1)\nelse if x == 3\n    print(3)\n'
      );
      press(branch, 'ADD_ELSE', '+');
      press(branch, 'MORE', '+');
      assert.deepStrictEqual(save(workspace).blocks!.blocks[0].next!.block!.extraState, {elseIfs: 2, else: true});
      workspace.dispose();
    });

    it('gives a new parameter a name no other parameter has', () => {
      defineBlocks(Blockly, 'en');
      const workspace = load(blocks('function f(b)\n    return b'));
      const definition = top(workspace);
      press(definition, 'END', '+');
      press(definition, 'END', '+');
      assert.strictEqual(written(save(workspace)), 'function f(b, a, c)\n    return b\n');
      workspace.dispose();
    });

    it('takes as many values as its function can, when another function is chosen', () => {
      defineBlocks(Blockly, 'en');
      const workspace = load(blocks('print(power(2, 3))'));
      const call = top(workspace).getInputTargetBlock('VALUE')!;
      call.setFieldValue('sqrt', 'FUNCTION');
      assert.strictEqual(written(save(workspace)).split('\n')[0], 'print(square_root(2))');
      assert.ok(!call.getInput('END')!.fieldRow.some(field => field instanceof Blockly.FieldImage));
      call.setFieldValue('round', 'FUNCTION');
      press(call, 'END', '+');
      assert.strictEqual(call.getInput('END')!.fieldRow.filter(field => field instanceof Blockly.FieldImage).length, 1);
      workspace.dispose();
    });

    it('adds code to a text, with a text after it', () => {
      defineBlocks(Blockly, 'en');
      const workspace = load(blocks('print("Hi")'));
      const text = top(workspace).getInputTargetBlock('VALUE')!;
      press(text, 'END', '+');
      const name = workspace.newBlock(BLOCK.VARIABLE);
      name.setFieldValue('n', 'NAME');
      text.getInput('CODE1')!.connection!.connect(name.outputConnection!);
      text.setFieldValue('!', 'TEXT2');
      assert.strictEqual(written(save(workspace)), 'print("Hi{n}!")\n');
      workspace.dispose();
    });

    it('is undone as one change', async () => {
      defineBlocks(Blockly, 'en');
      const workspace = load(blocks('print([1, 2])'));
      const list = top(workspace).getInputTargetBlock('VALUE')!;
      press(list, 'END', '-');
      await new Promise(resolve => setTimeout(resolve, 10));
      assert.strictEqual(written(save(workspace)).split('\n')[0], 'print([1])');
      workspace.undo(false);
      await new Promise(resolve => setTimeout(resolve, 10));
      assert.strictEqual(written(save(workspace)), 'print([1, 2])\n');
      workspace.dispose();
    });
  });
});
