import { safeRun } from '../../sharred';
import { getTriggerName } from './get-trigger-name';
import { logger } from '../../logger';
import type { Trigger } from '../../fc';

export const logInfoAsync = <TPayload extends { trigger: Trigger }>(
  payload: TPayload,
) => {
  void safeRun.async(async () => {
    logger.info(
      getTriggerName(payload.trigger),
      JSON.parse(JSON.stringify(payload)),
    );
  });
};
