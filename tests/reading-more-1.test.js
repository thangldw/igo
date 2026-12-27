import test from 'node:test';
import { PARTS, provePart } from './prove-more.js';

test(`extended problems have one winning first move and no shorter solution (1/${PARTS})`, () =>
  provePart(0));
