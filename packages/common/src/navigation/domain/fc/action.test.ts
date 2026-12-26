import { expect, test } from 'vitest';
import type { Dispatch, ScopedActions } from '../../../fc';
import type { NavigateAction } from './action';

type Action = ScopedActions<{ app: NavigateAction<'staff'> }>;

const checkNavigation = (dispatch: Dispatch<Action>) => {
  void dispatch('app/NavigateAction', { target: 'staff' });

  void dispatch('app/NavigateAction', {
    mode: 'document',
    target: '/api/auth/login',
    replace: true,
  });

  // @ts-expect-error The default router mode requires a registered name.
  void dispatch('app/NavigateAction', { target: '/staff' });

  // @ts-expect-error Explicit router mode also checks route names.
  void dispatch('app/NavigateAction', {
    mode: 'router',
    target: 'unknown',
  });

  // @ts-expect-error Document navigation requires a string target.
  void dispatch('app/NavigateAction', {
    mode: 'document',
    target: 123,
  });

  // @ts-expect-error Navigation always needs a target.
  void dispatch('app/NavigateAction');
};

test('tsc checks navigation dispatch arguments', () => {
  expect(checkNavigation).toBeTypeOf('function');
});
