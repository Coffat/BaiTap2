import { parsePass1Decision } from './modules/ai/tools/toolParser.js';

const res = parsePass1Decision('{"type":"no_tool","reason":"general_question"}');
console.log(JSON.stringify(res, null, 2));
