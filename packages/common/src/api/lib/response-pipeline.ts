import type { ApiResponsePipeline } from '../types/api-response-pipeline';
import type { ApiResponseValidator } from '../types/api-response-validator';

export const responsePipeline = {
  map: <TDto, TData>(mapResponse: (dto: TDto) => TData) => {
    return { mapResponse };
  },
  validate: (validate: ApiResponseValidator) => {
    return {
      validate,
      map: <TDto, TData>(
        mapResponse: (dto: TDto) => TData,
      ): Required<ApiResponsePipeline<TDto, TData>> => {
        return {
          validate,
          mapResponse,
        };
      },
    };
  },
};
