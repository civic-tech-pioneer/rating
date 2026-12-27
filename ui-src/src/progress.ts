/** Own progress while scores are hidden, F-RAT-3 (design/FUNCTIONAL.md 2.2; TECHNICAL.md section 6). */
/** An entry counts as rated once no own work item (an unrated, undeclined live dimension) is left on it. */
export const ownProgress = (entries: { subject: string }[], ownWork: { subject: string }[]) => {
  const open = new Set(ownWork.map(item => item.subject));
  return { rated: entries.filter(entry => !open.has(entry.subject)).length, total: entries.length };
};
export const progressText = (progress: { rated: number; total: number }) =>
  progress.total === 0 ? 'No entries yet' : `${progress.rated} of ${progress.total} ${progress.total === 1 ? 'entry' : 'entries'} rated`;
