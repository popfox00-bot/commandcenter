// 🔤 Text Removal, a way of the Vault's Editor: the photo editor with only its Text Removal tool
// (web/tools/editor/text-ui.js, mounted with `text`): the text in the photo found and suggested (read on the phone),
// or drawn along; just its letters taken off and what's behind them rebuilt. Its photo is kept apart from the other ways'.

import { mount as mountEditor } from '../../tools/editor/editor.js';

export function mount(host) {
  return mountEditor(host, { text: true });
}
