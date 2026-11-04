# CMIL as blocks

CMIL has two entries for [Blockly](https://developers.google.com/blockly), whose blocks a learner moves and fits together as a program: `cmil/blocks`, which reads a program as blocks and writes blocks as a program, both ways, and `cmil/blockly`, which gives a page's Blockly the blocks themselves. A block reads as its line does, in the words of the program's language, like `repeat (10) times` in English or `կրկնել (10) անգամ` in Armenian, since every language of CMIL has the same order of words.

`cmil/blocks` needs no Blockly: the blocks are the data of Blockly's JSON serialization, which `Blockly.serialization.workspaces.load()` loads and `save()` gives, so a worker or a server converts them too. `cmil/blockly` takes the page's Blockly, which is an optional peer dependency of CMIL (`^12`), so a page has one copy of it, the one its workspace uses, and npm installs none for `cmil` alone.

```
npm install blockly
```

## A program as blocks

```js
import * as Blockly from 'blockly';
import {blocksOf} from 'cmil/blocks';
import {defineBlocks} from 'cmil/blockly';

defineBlocks(Blockly, 'en');
const workspace = Blockly.inject(document.getElementById('blocks'));
const blocks = blocksOf('repeat 3 times\n    print("Hi")', 'en');
if (!('error' in blocks)) Blockly.serialization.workspaces.load(blocks.state, workspace);
```

`blocksOf(sourceCode, language)` gives `{state, lines}`, or the program's `{error}`, the first one `check()` gives, as `programOf()` does:

- `state`: the program as one stack of blocks, its statements one under the other, each value in its input. The blocks have ids `b1`, `b2` and so on, and no places, so Blockly puts the stack at the top.
- `lines`: the lines of each statement block, by its id, like `{b1: [1], b3: [2]}`: an `if` has the lines of its `else if`s and its `else` too, and a `do` the line of its `while`. A page marks the block of the line of the cursor with them.

A comment is the comment of a block: one on lines of its own, the comment of the statement after it, and one at the end of a line, of that line's block. Comments after the last statement are comments of the workspace.

A name keeps its letters as the program writes it the first time, like `Total`.

## Blocks as a program

```js
import {codeOf} from 'cmil/blocks';

const written = codeOf(Blockly.serialization.workspaces.save(workspace), 'en');
if ('code' in written) editor.setValue(written.code);
```

`codeOf(state, language)` writes the blocks of a workspace as a program, in CMIL's own form: the first word of each command, 4 spaces for each level, no `then`, a blank line before and after a function, the language's main quotes, parentheses only where the operators need them, and the comment of a block on the lines before it, each line starting with `# `. It gives:

- `{code, lines}`: the program, with the lines of each statement block of the program.
- `{incomplete}`: the ids of the program's blocks with an empty place, like an `if` without its condition or a name without letters. Nothing is written until they are filled. A block apart from the program, like one just taken from the palette, is written in a comment as it is, its empty places left out.
- `{inexact: true}`: blocks the program wouldn't read back as they are, like a text of two text parts side by side, which a program writes as one.
- `{error}`: the error the program would have before it runs, like a `return` outside a function or a name that is a command.

The program is the stack whose first block is a statement and is the highest on the workspace, then the leftmost. The other stacks and loose values are written after it, in comments, each line as the program would have it, so nothing on the workspace is lost; so are the comments of the workspace.

The program is written only when it reads back as the same blocks: `codeOf()` reads what it wrote, and gives `inexact` if the blocks differ from the program's. A program that has a command in a word other than its first one, like a synonym, comes back with the first one once its blocks are written.

`sameBlocks(a, b)` tells whether two workspaces have the same blocks: the same program, the same other stacks and the same comments of the workspace, whatever their places and ids, the names in small letters, as CMIL compares them, and numbers as numbers. `sameStack(a, b)` tells it of two stacks, from their first blocks.

## The blocks

Each block is of a category, `CATEGORY_OF`, with the block style of Blockly's themes for it, `STYLES`, so every theme colors CMIL's blocks, a dark one and a high contrast one too, and the blocks set no colors of their own: logic (`logic_blocks`), loops (`loop_blocks`), math (`math_blocks`), text (`text_blocks`), lists (`list_blocks`), variables (`variable_blocks`) and functions (`procedure_blocks`). `CATEGORY_STYLES` has the category styles for a toolbox's categories.

| Block | What | Fields | Inputs | Kept |
| --- | --- | --- | --- | --- |
| `cmil_print` | `print(value)` | | `VALUE` | |
| `cmil_assign` | `name = value` | `NAME` | `VALUE` | |
| `cmil_set_item` | `list[index] = value` | | `TARGET`, `INDEX`, `VALUE` | |
| `cmil_add`, `cmil_remove` | `add(list, value)`, `remove(list, value)` | | `LIST`, `VALUE` | |
| `cmil_call` | a call of a function of the program as a statement | `NAME` | `ARG0`… | `args` |
| `cmil_function` | `function name(parameters)` | `NAME`, `PARAM0`… | `BODY` | `params` |
| `cmil_return` | `return` with its value or without | | `VALUE` | |
| `cmil_if` | `if`, its `else if`s and its `else` | | `IF0`, `DO0`, `IF1`, `DO1`…, `ELSE` | `elseIfs`, `else` |
| `cmil_while` | `while condition` | | `CONDITION`, `DO` | |
| `cmil_do_while` | `do` … `while condition` | | `DO`, `CONDITION` | |
| `cmil_repeat` | `repeat count times` | | `COUNT`, `DO` | |
| `cmil_for`, `cmil_for_step` | `for name from a to b`, with `step c` | `NAME` | `FROM`, `TO`, `STEP`, `DO` | |
| `cmil_for_each` | `for name in list` | `NAME` | `LIST`, `DO` | |
| `cmil_break`, `cmil_continue` | `break`, `continue` | | | |
| `cmil_number` | a number, 0 or more; `-` is `cmil_negate` | `NUM` | | |
| `cmil_constant` | `pi` or `e` | `CONSTANT` | | |
| `cmil_boolean` | `true` or `false` | `BOOL` | | |
| `cmil_text` | a text, with its code in braces | `TEXT0`… | `CODE1`… | `parts` |
| `cmil_list` | `[items]` | | `ITEM0`… | `items` |
| `cmil_variable` | a name | `NAME` | | |
| `cmil_index` | `list[index]` | | `TARGET`, `INDEX` | |
| `cmil_input` | `input()` | | | |
| `cmil_math`, `cmil_text_function` | a function of the language, like `sqrt` or `length` | `FUNCTION` | `ARG0`… | `args` |
| `cmil_user_call` | a call of a function of the program as a value | `NAME` | `ARG0`… | `args` |
| `cmil_arithmetic`, `cmil_compare`, `cmil_logic` | `+ - * / %`, `== != < > <= >=`, `and or` | `OP` | `A`, `B` | |
| `cmil_negate`, `cmil_not` | `-` or `+` before a value, `not` | `OP`, none | `VALUE` | |
| `cmil_in` | `value in list` | | `A`, `B` | |

What a block keeps, its `extraState`, is the count of its parts: `args`, `params` and `items`; `elseIfs`, and `else`, whether it has one; and `parts`, a text's parts in order, each `'text'`, a field `TEXT<i>`, or `'code'`, an input `CODE<i>`. The fields of a text and of a name hold what the program writes in quotes, with its escapes, like `\n`, written as typed; a field names a command as its id, like `sqrt` and `and`, in every language. `BLOCK` has the types, and `STATEMENTS` those with a place above and below.

## The blocks in Blockly

`defineBlocks(Blockly, language)` gives a page's Blockly the blocks, labelled with the first words of a language, replacing those of another one. A block is labelled when it is made, so a page that changes the language of its program defines them again and loads its workspace again. It defines them again only when the language or the text field changes, so a page may call it each time it shows the blocks.

`defineBlocks(Blockly, language, {textField})` makes the words of a text with the page's own field, `textField(value)`, rather than Blockly's `FieldTextInput`, which shows one line and cuts it at 50 characters with `…`. A page that shows a long text in rows passes its field, like DevPulse's wrapped text field, which keeps the text one line and only draws it in rows. The field holds the text as Blockly's does, so the blocks save and read as before. Names, like a variable's, keep Blockly's field.

A block whose parts change has buttons: `+` after the items of a list, the values of a call and the parameters of a function adds one, and `-` takes the last one away; `+` in the first row of an `if` adds an `else if`, `-` after one takes it away, `+` before `else` adds it, and `-` after it takes it away; `+` at the end of a text adds code in braces with a text after it, and `-` takes the last code away. Blocks taken away with their part stay on the workspace. A new parameter takes a letter no other parameter has, and a function of the language another one is chosen for keeps as many values as it can take. Each change is one step of Blockly's undo.

`paletteOf(language)` gives the blocks a page offers to add, each category with its `name` in the language, like `Loops` or `Ցիկլեր`, and its blocks, as `Blockly.serialization.blocks.append()` takes them, like a toolbox's blocks or the items of a menu; their names, like `x` and `i`, are no word of the language, as `i` is in Polish.

```js
import {CATEGORY_STYLES, paletteOf} from 'cmil/blocks';

const toolbox = {
  kind: 'categoryToolbox',
  contents: paletteOf('en').map(({category, name, blocks}) => ({
    kind: 'category',
    name,
    categorystyle: CATEGORY_STYLES[category],
    contents: blocks.map(block => ({kind: 'block', ...block}))
  }))
};
```

`blockPaletteOf(Blockly, language)`, from `cmil/blockly`, is the palette as a menu names it, for a menu that shows names and no pictures, like DevPulse's add menu and linguacode.otanim.com's: each group with its `name` in the language and its blocks, each block with `label`, its row as it reads in the language, like `repeat 10 times` or `(" … {…} … ")`, with `…` where nothing is given yet and a text's code in braces; `isValue`, whether it goes in another block's place; and `state`, the block to add. Call it after `defineBlocks()` in that language: it reads the blocks in a workspace of its own that no one sees, and disposes of it.

`cheatsheetOf(language)` is the palette as a list of what each block does, for a page that lists the commands beside its lessons, and it needs no Blockly: each group of the palette with its `name` in the language and its entries, each with `id`, like `repeat`; `syntax`, the block as a program writes it, like `repeat 10 times` or `if … else`, with `…` in each empty place; and `gloss`, what it does in a few words of the language, like `runs a block n times`. The commands of a block's menu are an entry each, like `round(…)`, or one for a family, like `sin, cos, tan, cot (…)`, `… + - * / …` or `true, false`. Every language says what each entry does in at most 30 characters, a character of Chinese, Japanese or Korean counting as two, so each fits one row.

```js
import {cheatsheetOf} from 'cmil/blocks';

cheatsheetOf('en')[1];
// {category: 'loops', name: 'Loops', entries: [{id: 'repeat', syntax: 'repeat 10 times', gloss: 'runs a block n times'}, …]}
```

## A program and its blocks side by side

A page that shows a program and its blocks, both of which a learner edits, keeps them the same this way, as DevPulse does for Pulse Script:

- **Blocks follow the code.** When the code changes, the page reads it again with `blocksOf()` and loads the blocks, unless `sameBlocks()` finds the workspace's the same, which keeps the learner's places. While the code has an error, the blocks stay as they were and the page shows the error.
- **The code follows the blocks once an edit is done.** The page writes the code once for each finished change, never while a block is dragged or a field is being typed in, and not for a change it made itself by loading blocks.
- **The code changes only when it reads back as the same blocks.** While `codeOf()` gives `incomplete`, `inexact` or `error`, the code stays as it was, and the page says why, marking the incomplete blocks. Showing the blocks never changes the code: only an edit of the blocks does.
- **The code is CMIL's own form.** An edit of the blocks writes the whole program in it, so the code's own spacing, synonyms and the places of its comments give way to it then; typing in the code keeps them.

`programBlocksOf(Blockly, {language, blocks, fillIn, onLines, onError})`, from `cmil/blockly`, is this rule as a page's text-and-blocks sync asks of a language, like DevPulse's (`useDevPulseBlocklyTextSync` of `devpulse-addon-sdk-v2/blockly`), which decides when each is done:

- `read(code)` gives the program's blocks, or `null` while it has an error, and the workspace keeps what it shows.
- `load(workspace, shown)` shows them. A workspace with the same blocks in the same language keeps them where they are; others are made again and laid out with `cleanUpProgram()`. It gives `false` when the workspace wouldn't write this program, so the page only shows it.
- `write(workspace, code)` gives `null` while the workspace is the program shown, `{text}`, the program in CMIL's own form, or `{held}`, why it writes none: `incomplete`, `unwritable` or `error`. The incomplete blocks carry the warning `fillIn`, and `onError` has the error.

`onLines` has the lines of each block of the program, by its id on the workspace, after each `load` and each program written, for marking the block of the code's cursor. `blocks` is what the page gives `defineBlocks()`, the same each time.

`cleanUpProgram(Blockly, canvas)` lays a page's canvas out as Blockly's clean-up does, each stack at its start, one under the other, and then the comments of the workspace, like a program's last comment lines, under the blocks the same way, which Blockly's clean-up leaves where they are: a program's are over its first block. It is one step of Blockly's undo, so a page's Clean up gives it too.
