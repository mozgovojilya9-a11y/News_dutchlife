export type BlockKind = 'hook' | 'body' | 'punch' | 'cta';
export type ScriptBlock = { kind: BlockKind; timing: string; text: string };
export type ScriptDoc = {
  blocks: ScriptBlock[];
  caption: string;
  hashtags: string[];
  sources: { title: string; url: string }[];
  unverified: boolean;
};
