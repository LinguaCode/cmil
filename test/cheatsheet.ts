/**
 * The cheatsheet (src/blocks/cheatsheet.ts): every entry in every language, each a line of the program as the palette's
 * block writes it and a few words of what it does, short enough for one row beside the lessons.
 */
import assert from 'node:assert';
import {describe, it} from 'node:test';

import {languages} from '../src/index.ts';
import {CHEATSHEET, COMMAND, type Command} from '../src/constants/index.ts';
import {BLOCK, cheatsheetOf, paletteOf} from '../src/blocks/index.ts';
import {SOURCES} from '../src/blocks/cheatsheet.ts';
import {MATH_FUNCTIONS, TEXT_FUNCTIONS} from '../src/blocks/types.ts';
import translations from '../src/translations/index.ts';

//the room a text takes on a row: a wide character, like those of Chinese, Japanese and Korean, as two; a mark on a
//letter, like the vowels above and below Thai's, as none
const widthOf = (text: string) =>
  [...text].reduce(
    (width, character) =>
      width +
      (/\p{M}/u.test(character)
        ? 0
        : /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\u3000-\u303f\uff00-\uffef]/u.test(
              character
            )
          ? 2
          : 1),
    0
  );

//what an entry does, in a few words: about as much room as "runs, then repeats while true"
const BUDGET = 30;

describe('cheatsheet', () => {
  it('writes the palette’s blocks as lines of a program, a family of commands in one', () => {
    const lines = Object.fromEntries(
      cheatsheetOf('en').flatMap(({entries}) => entries.map(({id, syntax}) => [id, syntax]))
    );
    assert.deepStrictEqual(
      {
        if: lines.if,
        ifElse: lines.ifElse,
        compare: lines.compare,
        boolean: lines.boolean,
        repeat: lines.repeat,
        doWhile: lines.doWhile,
        forStep: lines.forStep,
        arithmetic: lines.arithmetic,
        pow: lines.pow,
        trig: lines.trig,
        log: lines.log,
        lnLg: lines.lnLg,
        print: lines.print,
        template: lines.template,
        setItem: lines.setItem,
        function: lines.function,
        return: lines.return
      },
      {
        if: 'if …',
        ifElse: 'if … else',
        compare: '… == != < > <= >= …',
        boolean: 'true, false',
        repeat: 'repeat 10 times',
        doWhile: 'do while …',
        forStep: 'for n from 1 to 10 step 2',
        arithmetic: '… + - * / …',
        pow: 'power(…, …)',
        trig: 'sin, cos, tan, cot (…)',
        log: 'log(…, …)',
        lnLg: 'ln, lg (…)',
        print: 'print("…")',
        template: '"…{…}…"',
        setItem: 'x[1] = …',
        function: 'function k()',
        return: 'return …'
      }
    );
  });

  for (const language of languages) {
    it(`${language} names each group of the palette, the cheatsheet's too, in its own words`, () => {
      const {categories} = translations[language];
      const names = Object.values(categories);
      //every group a name of its own, written as the language writes it, no space around it
      assert.ok(
        names.every(name => name !== '' && name === name.trim()),
        language
      );
      assert.strictEqual(new Set(names).size, names.length, language);
      assert.deepStrictEqual(
        paletteOf(language).map(({category, name}) => [category, name]),
        Object.entries(categories)
      );
      assert.deepStrictEqual(
        cheatsheetOf(language).map(({category, name}) => [category, name]),
        Object.entries(categories)
      );
    });

    it(`${language} has every entry once, in the palette's groups and order`, () => {
      const groups = cheatsheetOf(language);
      assert.deepStrictEqual(
        groups.flatMap(({entries}) => entries.map(({id}) => id)),
        [...CHEATSHEET]
      );
      const categories = paletteOf(language).map(({category}) => category);
      assert.deepStrictEqual(
        groups.map(({category}) => category),
        categories.filter(category => groups.some(group => group.category === category))
      );
      for (const {entries} of groups) {
        for (const {id, syntax} of entries) assert.match(syntax, /^\S(?:.*\S)?$/u, `${language} ${id}`);
      }
    });

    it(`${language} names every command of the palette's menus in its lines`, () => {
      const {words} = translations[language];
      const lines = cheatsheetOf(language)
        .flatMap(({entries}) => entries.map(({syntax}) => syntax))
        .join('\n');
      for (const command of [
        ...MATH_FUNCTIONS,
        ...TEXT_FUNCTIONS,
        COMMAND.PI,
        COMMAND.E,
        COMMAND.TRUE,
        COMMAND.FALSE
      ]) {
        assert.ok(lines.includes(words[command as Command][0]), `${language} ${command}`);
      }
    });

    it(`${language} says what each entry does in at most ${BUDGET} characters' room`, () => {
      const {cheatsheet} = translations[language];
      const long = Object.entries(cheatsheet).filter(([, gloss]) => !gloss.trim() || widthOf(gloss) > BUDGET);
      assert.deepStrictEqual(
        long.map(([id, gloss]) => `${id}: ${gloss} (${widthOf(gloss)})`),
        []
      );
    });
  }

  it('has an entry for every block of the palette, but a number and a call that gives a value', () => {
    for (const language of languages) {
      const blocks = paletteOf(language).flatMap(({blocks}) => blocks);
      const places = blocks
        .map(({type}, index) => `${type} ${blocks.slice(0, index).filter(block => block.type === type).length}`)
        .filter(place => !place.startsWith(`${BLOCK.NUMBER} `) && !place.startsWith(`${BLOCK.USER_CALL} `));
      const sources = new Set(Object.values(SOURCES).map(({type, nth = 0}) => `${type} ${nth}`));
      assert.deepStrictEqual(
        places.filter(place => !sources.has(place)),
        [],
        language
      );
    }
  });
});
