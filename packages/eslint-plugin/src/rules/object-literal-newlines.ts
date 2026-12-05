import { ESLintUtils, type TSESTree } from '@typescript-eslint/utils';

export const objectLiteralNewlines = ESLintUtils.RuleCreator.withoutDocs({
  meta: {
    type: 'layout',
    fixable: 'whitespace',
    schema: [],
    messages: {
      property: 'Put this object property on its own line.',
      closingBrace: 'Put the closing brace of this object on its own line.',
    },
  },
  defaultOptions: [],
  create(context) {
    const source = context.sourceCode;
    const protectedLines = new Set<number>();

    source.getAllComments().forEach((comment) => {
      if (/^\s*eslint-disable-line\b/u.test(comment.value)) {
        protectedLines.add(comment.loc.end.line);
      } else if (
        /^\s*(?:eslint-disable-next-line|@ts-expect-error|@ts-ignore)\b/u.test(
          comment.value,
        )
      ) {
        protectedLines.add(comment.loc.end.line + 1);
      }
    });

    return {
      ObjectExpression(node) {
        const [first] = node.properties;

        if (
          !first ||
          (node.properties.length === 1 &&
            first.loc.start.line === first.loc.end.line)
        ) {
          return;
        }

        const reportBefore = (
          token: TSESTree.Token | null,
          messageId: 'property' | 'closingBrace',
        ) => {
          if (!token) {
            return;
          }

          let boundary: TSESTree.Token | TSESTree.Comment = token;
          let previous = source.getTokenBefore(boundary, {
            includeComments: true,
          });

          // Keep inline comments next to the token that follows them.
          while (
            previous?.type === 'Block' &&
            previous.loc.end.line === boundary.loc.start.line
          ) {
            boundary = previous;

            previous = source.getTokenBefore(boundary, {
              includeComments: true,
            });
          }

          if (previous?.loc.end.line === boundary.loc.start.line) {
            const range = [previous.range[1], boundary.range[0]] as const;

            context.report({
              node,
              loc: token.loc,
              messageId,
              fix(fixer) {
                if (protectedLines.has(boundary.loc.start.line)) {
                  return null;
                }

                return fixer.replaceTextRange(range, '\n');
              },
            });
          }
        };

        node.properties.forEach((property) => {
          reportBefore(source.getFirstToken(property), 'property');
        });

        reportBefore(source.getLastToken(node), 'closingBrace');
      },
    };
  },
});
