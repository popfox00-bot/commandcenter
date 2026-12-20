// 🩹 Blemish, a way of the Vault's Editor: the photo editor with only its Blemish tool (web/tools/editor/blemish-ui.js,
// mounted with `blemish`): tap a spot or drag across text, a logo or a mark, and it's taken out and the space rebuilt
// from the photo around it (web/tools/editor/blemish.js). Its photo is kept apart from the other ways'.

import { mount as mountEditor } from '../../tools/editor/editor.js';

export function mount(host) {
  return mountEditor(host, { blemish: true });
}
