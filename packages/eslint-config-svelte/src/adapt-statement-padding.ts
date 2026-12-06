import type { ESLint, Linter, Rule } from 'eslint';
import type { AST } from 'svelte-eslint-parser';

type Node = AST.SvelteNode | Rule.Node;
type Listener = (node: Node) => void;

const ruleName = 'padding-line-between-statements';
const plugins = new WeakMap<ESLint.Plugin, ESLint.Plugin>();

// Stylistic inserts LF even into CRLF files. Normalize only its generated edits;
// do not rewrite existing source or change fix ranges/comment placement.
const withLineEndings = (context: Rule.RuleContext): Rule.RuleContext => {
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

const adaptRule = (rule: Rule.RuleModule): Rule.RuleModule => {
  return {
    ...rule,
    create: (context) => {
      if (!context.sourceCode.parserServices.isSvelte) {
        return rule.create(context);
      }

      const original = rule.create(withLineEndings(context));

      // ESLint's listener types describe ESTree; the Svelte parser adds its own
      // nodes. Only this rule receives isolated parent views; the shared AST and
      // SourceCode (including token ranges used by the upstream fixer) stay intact.
      const listeners = original as unknown as Record<string, Listener>;
      const enterScript = listeners.BlockStatement;
      const exitScript = listeners['BlockStatement:exit'];

      if (
        typeof enterScript !== 'function' ||
        typeof exitScript !== 'function'
      ) {
        throw new TypeError(
          'Svelte statement padding requires Stylistic BlockStatement scope listeners',
        );
      }

      const views = new WeakMap<Node, Node>();
      const view = (node: Node): Node => {
        if (node.parent?.type !== 'SvelteScriptElement') {
          return node;
        }

        if (!views.has(node)) {
          const parent = {
            ...context.sourceCode.ast,
            parent: null,
            body: [] as AST.SvelteScriptElement['body'],
          };

          parent.body = node.parent.body.map((statement) => {
            const source = statement as Node;
            // Legacy `$:` is a labeled statement in JavaScript. Expose that
            // shape only to Stylistic so its existing label unwrapping applies.
            const copy =
              source.type === 'SvelteReactiveStatement'
                ? {
                    ...source,
                    type: 'LabeledStatement' as const,
                    parent,
                  }
                : {
                    ...statement,
                    parent,
                  };

            views.set(statement as Node, copy);

            return copy;
          });
        }

        return views.get(node) ?? node;
      };
      const adapted = Object.fromEntries(
        Object.entries(listeners).map(([selector, listener]) => {
          return [
            selector,
            (node: Node) => {
              return listener(view(node));
            },
          ];
        }),
      );

      return {
        ...adapted,
        // A scope per script prevents pairs across instance/module boundaries.
        // Flush pending pairs only at the real Program:exit, once per file.
        SvelteScriptElement: enterScript,
        'SvelteScriptElement:exit': exitScript,
      };
    },
  };
};

/** Keep one plugin identity across all overlapping layers and factory calls. */
export const adaptStatementPadding = (layer: Linter.Config): Linter.Config => {
  const plugin = layer.plugins?.['@stylistic'];
  const rule = plugin?.rules?.[ruleName];

  if (!plugin || !rule || !('create' in rule)) {
    return layer;
  }

  let adapted = plugins.get(plugin);

  if (!adapted) {
    adapted = {
      ...plugin,
      rules: {
        ...plugin.rules,
        [ruleName]: adaptRule(rule),
      },
    };

    plugins.set(plugin, adapted);
  }

  return {
    ...layer,
    plugins: {
      ...layer.plugins,
      '@stylistic': adapted,
    },
  };
};
