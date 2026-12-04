import { define, responsePipeline } from '@gost-kit/common';
import type { Paths } from '../../../../api/paths';
import { mapUser } from '../mappers/map-user';

export const loadUser = define.operation<Paths>()({
  method: 'post',
  url: '/user',
  response: responsePipeline.map(mapUser),
});
