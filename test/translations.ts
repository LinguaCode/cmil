//packages
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import {describe, it} from 'node:test';

import type {Command} from '../src/constants/index.ts';
import translations from '../src/translations/index.ts';
import {Session, languages, quotesOf} from '../src/index.ts';
import {DOCS_PATH, translationsTable} from '../scripts/translations-table.ts';

const LANGUAGES_PATH = path.join(import.meta.dirname, '../src/translations/languages');

const commandsOf = (language: string) => Object.keys(translations[language].words).sort();

//the first word of a command in a language
const wordOf = (language: string, command: Command) => translations[language].words[command][0];

const run = (code: string, language: string) => new Session(code, language).run();

//the marks a language doesn't use in its messages, with those it uses instead
const FORBIDDEN: Record<string, [RegExp, string][]> = {
  //Armenian: ՛ for an exclamation or an emphasis, ՞ for a question, ։ at the end of a sentence, ՝ or ․ for a colon
  'hy-AM': [
    [/[!?;:]/, '՛ ՞ ։ ՝'],
    [/՜/, '՛'],
    [/\.(\s|$)/, '։']
  ],
  //Greek ends a question with ;
  el: [[/\?/, ';']],
  //Arabic has its own question mark, comma and semicolon
  ar: [[/[?,;]/, '؟ ، ؛']],
  //Chinese and Japanese write their marks full-width
  'zh-CN': [
    [/[!?,:;]/, '！？，：；'],
    [/\.(\s|$)/, '。']
  ],
  ja: [
    [/[!?,:;]/, '！？，：；'],
    [/\.(\s|$)/, '。']
  ]
};

//the problems of a message's words with the punctuation of its language; what it quotes, like names, and its
//placeholders aren't words
const punctuationOf = (message: string, language: string): string[] => {
  const prose = quotesOf(language)
    .reduce(
      (prose, [open, close]) =>
        prose
          .split(open)
          .map((part, index) => (index ? part.split(close).slice(1).join(close) : part))
          .join('Q'),
      message
    )
    .replace(/\{[^{}]*\}/g, 'X');
  const problems = (FORBIDDEN[language] ?? []).filter(([mark]) => mark.test(prose)).map(([, instead]) => instead);
  //no double spaces, and no space before a comma or a full stop
  if (/ {2}| [,.]/.test(prose.trim())) problems.push('spaces');
  //Spanish opens what it ends: ¡…! and ¿…?
  if (
    language === 'es-ES' &&
    (prose.split('!').length !== prose.split('¡').length || prose.split('?').length !== prose.split('¿').length)
  ) {
    problems.push('¡ ¿');
  }
  //French puts a space before ! ? : and ;
  if (language === 'fr' && /[^\s\u00a0\u202f][!?:;]/.test(prose)) problems.push('a space before ! ? : ;');
  return problems;
};

describe('translations', () => {
  it('index lists every language file', () => {
    const files = fs
      .readdirSync(LANGUAGES_PATH)
      .map(file => path.basename(file, '.ts'))
      .sort();

    assert.deepStrictEqual(Object.keys(translations).sort(), files);
    assert.deepStrictEqual([...languages].sort(), files);
  });

  it('docs/translations.md is up to date, run npm run translations-table', () => {
    assert.strictEqual(fs.readFileSync(DOCS_PATH, 'utf8'), translationsTable());
  });

  Object.keys(translations).forEach(language => {
    it(`${language} defines every command`, () => {
      assert.deepStrictEqual(commandsOf(language), commandsOf('en'));

      Object.entries(translations[language].words).forEach(([command, words]) => {
        assert.ok(words.length, `${language}: ${command}`);
        words.forEach(word => assert.ok(word.trim() === word && word.length, `${language}: ${command}: '${word}'`));
      });
    });

    it(`${language} gives every word one command`, () => {
      const commands = new Map<string, string>();
      Object.entries(translations[language].words).forEach(([command, words]) => {
        words.forEach(word => {
          const key = word.toLowerCase();
          assert.ok(!commands.has(key) || commands.get(key) === command, `${key}: ${commands.get(key)} and ${command}`);
          commands.set(key, command);
        });
      });
    });

    it(`${language} runs its constants, booleans and ceil`, () => {
      const word = (command: Command) => wordOf(language, command);
      const lines = [
        `${word('print')}(${word('pi')} > 3)`,
        `${word('print')}(${word('e')} > 2)`,
        `${word('print')}(${word('true')} ${word('and')} ${word('not')} ${word('false')})`,
        `${word('print')}(${word('ceil')}(1.2))`
      ];
      const step = run(lines.join('\n'), language);
      const yes = word('true');
      assert.deepStrictEqual(step, {state: 'end', output: [yes, yes, yes, '2']}, lines.join('\n'));
    });

    it(`${language} writes its messages in its own punctuation`, () => {
      const {messages, warnings, conversion, cheatsheet} = translations[language];
      //every message, each plural form of one too, and what each entry of the cheatsheet does
      const all = [
        ...Object.entries(messages),
        ...Object.entries(warnings),
        ...Object.entries(conversion),
        ...Object.entries(cheatsheet)
      ];
      const texts = all.flatMap(([id, message]) =>
        typeof message === 'string'
          ? [[id, message]]
          : Object.entries(message).map(([form, text]) => [`${id}.${form}`, text])
      );
      const wrong = texts.flatMap(([id, text]) => {
        const problems = punctuationOf(text, language);
        return problems.length ? [`${id}: ${text} (${problems.join(', ')})`] : [];
      });
      assert.deepStrictEqual(wrong, []);
    });
  });
});
