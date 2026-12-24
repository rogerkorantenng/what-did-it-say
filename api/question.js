// Vercel function. The same handler serves server/index.mjs and `npm run dev`.
import { makeHandler } from '../server/question.mjs';

export const config = { maxDuration: 30 };
export default makeHandler();
