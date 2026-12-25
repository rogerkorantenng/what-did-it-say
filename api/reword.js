// Vercel function. The same handler serves server/index.mjs and `npm run dev`.
import { makeRewordHandler } from '../server/reword.mjs';

export const config = { maxDuration: 30 };
export default makeRewordHandler();
