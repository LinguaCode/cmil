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
import {
  blockPaletteOf,
  cleanUpProgram,
  defineBlocks,
  programBlocksOf,
  type ProgramLines
} from '../src/blockly/index.ts';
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

  it('lays a canvas out with the comments of the workspace under its blocks, as one step', () => {
    //a page's canvas, as far as its layout goes: two stacks Blockly's clean-up laid out, and two comments where a
    //program's reading leaves them, over its first block
    type Bounds = {left: number; top: number; bottom: number};
    const bounds = (left: number, top: number, height: number): Bounds => ({left, top, bottom: top + height});
    const comment = (at: Bounds) => ({
      at,
      getBoundingRectangle() {
        return this.at;
      },
      moveBy(dx: number, dy: number) {
        this.at = bounds(this.at.left + dx, this.at.top + dy, this.at.bottom - this.at.top);
      }
    });
    const comments = [comment(bounds(30, 0, 50)), comment(bounds(0, 0, 20))];
    const groups: string[] = [];
    const canvas = {
      cleanUp: () => groups.push(Blockly.Events.getGroup()),
      getRenderer: () => ({getConstants: () => ({MIN_BLOCK_HEIGHT: 24})}),
      getTopBlocks: () => [
        {getBoundingRectangle: () => bounds(0, 0, 40)},
        {getBoundingRectangle: () => bounds(0, 64, 30)}
      ],
      getTopComments: () => comments,
      setResizesEnabled: () => undefined
    };
    cleanUpProgram(Blockly, canvas as unknown as BlocklyCore.WorkspaceSvg);
    //under the last block, at the start, one under the other, as Blockly's clean-up places the blocks
    assert.deepStrictEqual(
      comments.map(({at}) => at),
      [bounds(0, 118, 50), bounds(0, 192, 20)]
    );
    //Blockly's clean-up and the comments' moves are one step of its undo
    assert.strictEqual(groups.length, 1);
    assert.notStrictEqual(groups[0], '');
    assert.strictEqual(Blockly.Events.getGroup(), '');
  });

  it('makes the words of a text with the page’s own field, and Blockly’s without one', () => {
    class PageText extends Blockly.FieldTextInput {}
    defineBlocks(Blockly, 'en', {textField: value => new PageText(value)});
    const workspace = load(blocks('print("Hello, {name}! How are you?")'));
    const value = top(workspace).getInputTargetBlock('VALUE')!;
    const texts = value.inputList.flatMap(input => input.fieldRow).filter(field => field.name?.startsWith('TEXT'));
    assert.deepStrictEqual(
      texts.map(field => [field instanceof PageText, field.getValue()]),
      [
        [true, 'Hello, '],
        [true, '! How are you?']
      ]
    );
    //a name is no text
    const named = load(blocks('x = 1'));
    assert.ok(!(top(named).getField('NAME') instanceof PageText));
    named.dispose();
    workspace.dispose();
    defineBlocks(Blockly, 'en');
    const plain = load(blocks('print("Hello")'));
    assert.ok(!(top(plain).getInputTargetBlock('VALUE')!.getField('TEXT0') instanceof PageText));
    plain.dispose();
  });

  describe('the palette as a menu names it', () => {
    const labels = (language: string): Record<string, string[]> => {
      defineBlocks(Blockly, language);
      return Object.fromEntries(
        blockPaletteOf(Blockly, language).map(({blocks, category}) => [
          category,
          blocks.map(({isValue, label}) => (isValue ? `(${label})` : label))
        ])
      );
    };

    it('names each block as its row reads, a value in brackets here, a gap where nothing is given yet', () => {
      const en = labels('en');
      assert.deepStrictEqual(en.logic, ['if …', 'if … else', '(… == …)', '(… and …)', '(not …)', '(true)', '(… in …)']);
      assert.deepStrictEqual(en.loops, [
        'repeat 10 times',
        'while …',
        'do while …',
        'for n from 1 to 10',
        'for n from 1 to 10 step 2',
        'for i in …',
        'break',
        'continue'
      ]);
      //a text's code in braces, as a program writes it
      assert.deepStrictEqual(en.text, ['print (" … ")', '(" … ")', '(" … {…} … ")', '(input ())', '(length_of (…))']);
      assert.deepStrictEqual(en.functions, ['function k ()', 'return …', 'k ()', '(k ())']);
    });

    it('names them in the words of the program’s language', () => {
      assert.deepStrictEqual(labels('hy-AM').loops.slice(0, 2), ['կրկնել 10 անգամ', 'մինչ …']);
      assert.deepStrictEqual(labels('ja').text[0], '出力 (「 … 」)');
    });

    it('has every group of the palette, in its order, and leaves no block behind', () => {
      defineBlocks(Blockly, 'en');
      const before = Blockly.Workspace.getAll().length;
      const groups = blockPaletteOf(Blockly, 'en');
      assert.deepStrictEqual(
        groups.map(({category, name}) => [category, name]),
        [
          ['logic', 'Logic'],
          ['loops', 'Loops'],
          ['math', 'Math'],
          ['text', 'Text'],
          ['lists', 'Lists'],
          ['variables', 'Variables'],
          ['functions', 'Functions']
        ]
      );
      assert.deepStrictEqual(
        groups.map(({blocks}) => blocks.map(({state}) => state)),
        paletteOf('en').map(({blocks}) => blocks)
      );
      assert.strictEqual(Blockly.Workspace.getAll().length, before);
    });
  });

  describe('a program and its blocks kept the same', () => {
    //a canvas without a page, and the program's blocks on it as a page's sync keeps them
    const synced = (language = 'en') => {
      const lines: ProgramLines[] = [];
      const program = programBlocksOf(Blockly, {language, fillIn: 'Fill it in', onLines: next => lines.push(next)});
      return {lines, program, workspace: new Blockly.Workspace()};
    };

    it('reads a program into its blocks, and nothing while it has an error', () => {
      const {program, workspace} = synced();
      assert.deepStrictEqual(program.read('print(1)')?.state, blocks('print(1)'));
      assert.strictEqual(program.read('print(1'), null);
      workspace.dispose();
    });

    it('shows them with the lines of each block, and writes nothing while they are the program', () => {
      const {lines, program, workspace} = synced();
      assert.strictEqual(program.load(workspace, program.read('x = 1\nprint(x)')!), true);
      const ids = Object.keys(lines.at(-1)!);
      assert.deepStrictEqual(
        ids.map(id => workspace.getBlockById(id)?.type),
        [BLOCK.ASSIGN, BLOCK.PRINT]
      );
      assert.deepStrictEqual(Object.values(lines.at(-1)!), [[1], [2]]);
      assert.strictEqual(program.write(workspace, 'x = 1\nprint(x)'), null);
      workspace.dispose();
    });

    it('keeps the blocks where they are when the same program comes back, with its lines on them', () => {
      const {lines, program, workspace} = synced();
      program.load(workspace, program.read('x = 1\nprint(x)')!);
      const shown = workspace.getAllBlocks(false).map(({id}) => id);
      program.load(workspace, program.read('x = 1\n\nprint(x)')!);
      assert.deepStrictEqual(
        workspace.getAllBlocks(false).map(({id}) => id),
        shown
      );
      assert.deepStrictEqual(Object.values(lines.at(-1)!), [[1], [3]]);
      workspace.dispose();
    });

    it('makes the blocks again in another language', () => {
      const {program, workspace} = synced();
      program.load(workspace, program.read('print(1)')!);
      const shown = top(workspace);
      defineBlocks(Blockly, 'hy-AM');
      const armenian = programBlocksOf(Blockly, {language: 'hy-AM', fillIn: '', onLines: () => undefined});
      armenian.load(workspace, armenian.read(translate('print(1)', 'en', 'hy-AM'))!);
      assert.ok(shown.isDisposed());
      assert.notStrictEqual(top(workspace), shown);
      defineBlocks(Blockly, 'en');
      workspace.dispose();
    });

    it('writes an edit as the program in CMIL’s own form, and holds one with a place to fill', () => {
      const {lines, program, workspace} = synced();
      program.load(workspace, program.read('print(1)')!);
      const number = top(workspace).getInputTargetBlock('VALUE')!;
      number.setFieldValue(2, 'NUM');
      assert.deepStrictEqual(program.write(workspace, 'print(1)'), {text: 'print(2)'});
      assert.deepStrictEqual(Object.values(lines.at(-1)!), [[1]]);
      number.dispose(false);
      assert.deepStrictEqual(program.write(workspace, 'print(2)'), {held: 'incomplete'});
      workspace.dispose();
    });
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
