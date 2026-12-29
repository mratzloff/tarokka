import json from './data.json';
import type {Data} from './types';

/** The cards, the spread, and the artwork. The tests check that data.json matches the type. */
export const data = json as Data;
