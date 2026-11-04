import type {Category, CheatsheetId, Command, ErrorId, WarningId} from '../constants/index.ts';

/** The words of each command in one language; the first is the main one, which translate() writes. */
export type Words = Record<Command, string[]>;

/** A message with a form for each plural category of its {count} in the language, like one and other in English. */
export type Plural = {other: string} & Partial<Record<Exclude<Intl.LDMLPluralRule, 'other'>, string>>;

/** The message of each error, with placeholders like {line}. */
export type Messages = Record<ErrorId, string | Plural>;

/** The message of each warning about a program, with placeholders like {text}. */
export type Warnings = Record<WarningId, string>;

/** Why a program can't be converted into a language whose values have one type each, with {line} and {target}. */
export type Conversion = {mixedTypes: string; mixedItems: string; fixedArrays: string};

/** A pair of quotes around texts, like « and ». */
export type Quotes = [open: string, close: string];

/**
 * What each entry of the cheatsheet does, in a few words: about as many as “runs a block n times”, which a list beside the
 * lessons shows on one row.
 */
export type Cheatsheet = Record<CheatsheetId, string>;

/** The name of each group of blocks, as a page's add menu and the cheatsheet show it, like “Loops”. */
export type Categories = Record<Category, string>;

/**
 * The commands, the quotes, the messages of the errors and the warnings, the names of the groups of blocks and the
 * cheatsheet of one language.
 */
export type Translation = {
  words: Words;
  /** The quotes of texts in the language, besides "…", '…' and «…», which every language has; translate() writes the first. */
  quotes: Quotes[];
  messages: Messages;
  warnings: Warnings;
  conversion: Conversion;
  categories: Categories;
  cheatsheet: Cheatsheet;
};
