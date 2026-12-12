import type { ESLint, Rule } from 'eslint';
import original from '@stylistic/eslint-plugin';

// The statement-padding rule inserts LF even into CRLF files. Normalize only its generated edits;
// do not rewrite existing source or change fix ranges/comment placement.
export const withLineEndings = (
  context: Rule.RuleContext,
): Rule.RuleContext => {
  if (!context.sourceCode.text.includes('\r\n')) {
    return context;
  }

  const normalize = (fix: Rule.Fix): Rule.Fix => {
    return {
      ...fix,
      text: fix.text.replace(/\r\n|\r|\n/g, '\r\n'),
    };
  };

  return Object.create(context, {
    report: {
      value: (descriptor: Rule.ReportDescriptor) => {
        const { fix, ...report } = descriptor;

        context.report({
          ...report,
          fix:
            fix &&
            ((fixer) => {
              const edits = fix(fixer);

              if (!edits) {
                return edits;
              }

              return 'text' in edits
                ? normalize(edits)
                : Array.from(edits, normalize);
            }),
        });
      },
    },
  });
};

const padding = original.rules['padding-line-between-statements'];

// One owned plugin identity for both JavaScript and TypeScript registrations.
// Keep the full rule module, replacing only its context-aware create function.
export const stylistic: ESLint.Plugin = {
  ...original,
  // Upstream presets register the original identity; compose their rules only.
  configs: {},
  rules: {
    ...original.rules,
    'padding-line-between-statements': {
      ...padding,
      create: (context: Rule.RuleContext) => {
        return padding.create(withLineEndings(context));
      },
    },
  },
};
