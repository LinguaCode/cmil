/**
 * Programs as blocks and blocks as programs (src/blocks/): every program of the specification, in every language,
 * reads as blocks that write it back as a program that prints the same, and reads back as the same blocks.
 */
import assert from 'node:assert';
import {describe, it} from 'node:test';

import {Session, languages, translate} from '../src/index.ts';
import {
  BLOCK,
  blocksOf,
  codeOf,
  paletteOf,
  sameBlocks,
  type BlockState,
  type WorkspaceState
} from '../src/blocks/index.ts';
import translations from '../src/translations/index.ts';
import {SUCCESSES} from './collection/programs.ts';

const read = (code: string, language = 'en') => {
  const blocks = blocksOf(code, language);
  assert.ok(!('error' in blocks), JSON.stringify(blocks));
  return blocks;
};
const write = (state: WorkspaceState, language = 'en') => {
  const written = codeOf(state, language);
  assert.ok('code' in written, JSON.stringify(written));
  return written;
};
//a program written again from its blocks
const again = (code: string, language = 'en') => write(read(code, language).state, language).code;
const workspace = (...blocks: BlockState[]): WorkspaceState => ({blocks: {languageVersion: 0, blocks}});

//what a program prints, answering its inputs
const outputOf = (code: string, language: string, inputs: (string | number)[] = []) => {
  const answers = inputs.slice();
  const session = new Session(code, language, {random: () => 0.5});
  let step = session.run();
  let output = step.output;
  while (step.state === 'input') {
    step = session.input(answers.shift() ?? '');
    output = output.concat(step.output);
  }
  return {output, error: step.error};
};

describe('blocks', () => {
  describe('every program of the specification', () => {
    for (const language of languages) {
      it(`reads as blocks that write it back as the same program in ${language}`, () => {
        for (const spec of SUCCESSES) {
          const code = spec.language === language ? spec.code! : translate(spec.code!, spec.language, language);
          const blocks = read(code, language);
          const written = write(blocks.state, language);
          const message = `${spec.path}\n${code}\n== written ==\n${written.code}`;
          assert.ok(sameBlocks(blocks.state, read(written.code, language).state), message);
          assert.strictEqual(again(written.code, language), written.code, message);
          assert.deepStrictEqual(
            outputOf(written.code, language, spec.inputs),
            outputOf(code, language, spec.inputs),
            message
          );
        }
      });
    }
  });

  describe('blocks of a program', () => {
    it('are the statements chained under each other, with their values in their inputs', () => {
      const {state, lines} = read('Total = 1 + 2\nprint(total)');
      assert.deepStrictEqual(state, {
        blocks: {
          languageVersion: 0,
          blocks: [
            {
              type: BLOCK.ASSIGN,
              id: 'b1',
              fields: {NAME: 'Total'},
              inputs: {
                VALUE: {
                  block: {
                    type: BLOCK.ARITHMETIC,
                    id: 'b4',
                    fields: {OP: '+'},
                    inputs: {
                      A: {block: {type: BLOCK.NUMBER, id: 'b2', fields: {NUM: 1}}},
                      B: {block: {type: BLOCK.NUMBER, id: 'b3', fields: {NUM: 2}}}
                    }
                  }
                }
              },
              next: {
                block: {
                  type: BLOCK.PRINT,
                  id: 'b5',
                  inputs: {VALUE: {block: {type: BLOCK.VARIABLE, id: 'b6', fields: {NAME: 'Total'}}}}
                }
              }
            }
          ]
        }
      });
      assert.deepStrictEqual(lines, {b1: [1], b5: [2]});
    });

    it('have the lines of an if, its else ifs and its else, and of a do and its while', () => {
      const {lines} = read(
        'x = 1\nif x > 1\n    print(1)\nelse if x < 0\n    print(2)\nelse\n    print(3)\ndo\n    x = x + 1\nwhile x < 3'
      );
      assert.deepStrictEqual(Object.values(lines), [[1], [2, 4, 6], [3], [5], [7], [8, 10], [9]]);
    });

    it('have the comments on the block of the line after them, or of their own line, and the last ones on the workspace', () => {
      const {state} = read('# start\n#\n# here\nx = 1 # one\nprint(x)\n# end');
      const [first] = state.blocks!.blocks;
      assert.strictEqual(first.icons?.comment?.text, 'start\n\nhere\none');
      assert.strictEqual(first.next?.block?.icons, undefined);
      assert.deepStrictEqual(state.workspaceComments, [{id: 'c1', text: 'end'}]);
      assert.strictEqual(
        again('# start\n#\n# here\nx = 1 # one\nprint(x)\n# end'),
        '# start\n#\n# here\n# one\nx = 1\nprint(x)\n\n# end\n'
      );
    });

    it('are a text with its code as the parts of one block, and the escapes of a text as written', () => {
      const {state} = read('name = "Ani"\nprint("Hi, {name}! \\{ok} \\\\ \\"\\n")');
      const text = state.blocks!.blocks[0].next!.block!.inputs!.VALUE.block!;
      assert.deepStrictEqual(text.extraState, {parts: ['text', 'code', 'text']});
      assert.deepStrictEqual(text.fields, {TEXT0: 'Hi, ', TEXT2: '! {ok} \\\\ "\\n'});
      assert.strictEqual(
        again('name = "Ani"\nprint("Hi, {name}! \\{ok} \\\\ \\"\\n")'),
        'name = "Ani"\nprint("Hi, {name}! \\{ok} \\\\ \\"\\n")\n'
      );
    });

    it('are written with the first words and the quotes of the language', () => {
      const {words} = translations['hy-AM'];
      const code = `${words.print[0]}("բարև" + ${words.true[0]})`;
      assert.strictEqual(again(code, 'hy-AM'), `${words.print[0]}(«բարև» + ${words.true[0]})\n`);
    });

    it('are the error of a program that has one', () => {
      assert.deepStrictEqual(blocksOf('print(', 'en'), {error: {id: 'syntaxError', line: 1}});
    });
  });

  describe('a program of blocks', () => {
    it('keeps the parentheses its operators need, and no others', () => {
      for (const code of [
        'print(1 - (2 - 3))',
        'print((1 + 2) * 3)',
        'print(1 + 2 * 3)',
        'print(not (true and false))',
        'print(not 1 == 2)',
        'print((not true) == false)',
        'x = 1\nprint(-(-x))',
        'x = [1]\nprint(-x[1])',
        'print(1 + 2 in [3])',
        'print((1 == 1) in [true])',
        'print(true or false and true)',
        'print((true or false) and true)'
      ]) {
        assert.strictEqual(again(code), `${code}\n`);
      }
    });

    it('sets a function apart by a blank line, and writes its body indented', () => {
      assert.strictEqual(
        again('x = 1\nfunction twice(n)\n    return n * 2\nprint(twice(x))'),
        'x = 1\n\nfunction twice(n)\n    return n * 2\n\nprint(twice(x))\n'
      );
    });

    it('is the program stack at the top, with the other stacks after it in comments', () => {
      const program = read('print(1)').state.blocks!.blocks[0];
      const loose = read('repeat 2 times\n    print(2)').state.blocks!.blocks[0];
      const value = read('print(3 + 4)').state.blocks!.blocks[0].inputs!.VALUE.block!;
      const written = write(workspace({...loose, y: 200}, {...program, y: 10}, {...value, y: 300}));
      assert.strictEqual(written.code, 'print(1)\n\n# repeat 2 times\n#     print(2)\n# 3 + 4\n');
      assert.deepStrictEqual(Object.keys(written.lines), [program.id]);
    });

    it('is not written while a block has an empty place, and names those blocks', () => {
      assert.deepStrictEqual(
        codeOf(workspace({type: BLOCK.IF, id: 'if', extraState: {elseIfs: 0, else: false}}), 'en'),
        {
          incomplete: ['if']
        }
      );
      assert.deepStrictEqual(
        codeOf(
          workspace({
            type: BLOCK.ASSIGN,
            id: 'set',
            fields: {NAME: ' '},
            inputs: {VALUE: {block: {type: BLOCK.INPUT}}}
          }),
          'en'
        ),
        {
          incomplete: ['set']
        }
      );
    });

    it('is written while a block apart from it has an empty place, which its comment leaves out', () => {
      const program = read('print(1)').state.blocks!.blocks[0];
      const loose: BlockState = {type: BLOCK.IF, id: 'new', y: 100, extraState: {elseIfs: 0, else: false}};
      assert.deepStrictEqual(write(workspace({...program, y: 0}, loose)).code, 'print(1)\n\n# if\n');
    });

    it('is not written when it would read back as other blocks', () => {
      const twoTexts: BlockState = {
        type: BLOCK.TEXT,
        extraState: {parts: ['text', 'text']},
        fields: {TEXT0: 'a', TEXT1: 'b'}
      };
      assert.deepStrictEqual(codeOf(workspace({type: BLOCK.PRINT, inputs: {VALUE: {block: twoTexts}}}), 'en'), {
        inexact: true
      });
    });

    it('is the error it would have before it runs, like a return outside a function', () => {
      assert.deepStrictEqual(codeOf(workspace({type: BLOCK.RETURN}), 'en'), {
        error: {id: 'syntaxError', line: 1, column: 1}
      });
      assert.deepStrictEqual(
        codeOf(
          workspace({type: BLOCK.ASSIGN, fields: {NAME: 'print'}, inputs: {VALUE: {block: {type: BLOCK.INPUT}}}}),
          'en'
        ),
        {
          error: {id: 'nameError', line: 1, column: 1, name: 'print'}
        }
      );
    });

    it('is the same program whatever the places, the ids and the letters of its names', () => {
      const a = read('Total = 1\nprint(total)').state;
      const b = read('total = 1.0\nprint(TOTAL)').state;
      b.blocks!.blocks[0] = {...b.blocks!.blocks[0], id: 'other', x: 40, y: 80};
      assert.ok(sameBlocks(a, b));
      assert.ok(!sameBlocks(a, read('total = 2\nprint(total)').state));
    });
  });

  describe('the palette', () => {
    it('gives blocks names that are no word of the language', () => {
      for (const language of languages) {
        const words = new Set(
          Object.values(translations[language].words)
            .flat()
            .map(word => word.toLowerCase())
        );
        const names = paletteOf(language).flatMap(({blocks}) =>
          (JSON.stringify(blocks).match(/"NAME":"[^"]+"/gu) ?? []).map(field => field.slice(8, -1))
        );
        for (const name of names) assert.ok(!words.has(name), `${language}: ${name}`);
      }
    });

    it('has a block of every type', () => {
      const types = new Set(JSON.stringify(paletteOf('en')).match(/cmil_[a-z_]+/gu));
      assert.deepStrictEqual(
        [...Object.values(BLOCK)].filter(type => !types.has(type)),
        []
      );
    });
  });
});
