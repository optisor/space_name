/** The three kinds of ground survey (survey design): m looked down, and cr. */
export const SURVEY_DEPTHS = [50, 150, 500] as const;
export const SURVEY_PRICES = [250, 1200, 5000] as const;
export const SURVEY_NAMES = ['Low', 'Middle', 'Deep and full'] as const;
export type Grade = 0 | 1 | 2;
