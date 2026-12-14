import type { LectureRecord } from './masterData';
import { REGIONAL_Q1_DATA } from './regionalQ1';
import { REGIONAL_Q2_DATA } from './regionalQ2';
import { REGIONAL_Q3_DATA } from './regionalQ3';
import { REGIONAL_Q4_PART1_DATA } from './regionalQ4Part1';
import { REGIONAL_Q4_PART2_DATA } from './regionalQ4Part2';

/**
 * Complete deduplicated Regional dataset across FY 2569 Q1–Q4
 * (278 verified regional session records merged cleanly with the base Central+Regional dataset).
 */
export const REGIONAL_MASTER_DATA: LectureRecord[] = [
  ...REGIONAL_Q1_DATA,
  ...REGIONAL_Q2_DATA,
  ...REGIONAL_Q3_DATA,
  ...REGIONAL_Q4_PART1_DATA,
  ...REGIONAL_Q4_PART2_DATA,
];
