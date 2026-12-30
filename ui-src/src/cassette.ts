/** Bind only rating-owned fields in a demo recording, per design/TECHNICAL.md section 6 (Demo). */
export type CassetteTemplate = { identity: string; subject: { kind: string; [key: string]: unknown }; [key: string]: unknown };

export const bindCassette = (template: CassetteTemplate, identity: string): CassetteTemplate => {
  if (!identity || template.identity !== ['local', 'rating'].join('/') || template.subject.kind !== ['local', 'rating#rating.todo'].join('/')) {
    throw new Error('invalid_demo_template');
  }
  return { ...template, identity, subject: { ...template.subject, kind: `${identity}#rating.todo` } };
};
