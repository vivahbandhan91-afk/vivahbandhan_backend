import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

export interface ResponseEnvelope<T> {
  success: boolean;
  message?: string;
  data: T;
}

@Injectable()
export class TransformResponseInterceptor<T>
  implements NestInterceptor<T, ResponseEnvelope<T>>
{
  intercept(
    context: ExecutionContext,
    next: CallHandler,
  ): Observable<ResponseEnvelope<T>> {
    return next.handle().pipe(
      map((data) => {
        let message = 'Operation successful';
        let responseData = data;

        if (data && typeof data === 'object' && 'message' in data && 'data' in data) {
          const { message: msg, data: innerData, ...rest } = data;
          return {
            success: true,
            message: msg || message,
            ...rest,
            data: innerData,
          };
        } else if (data && typeof data === 'object' && 'message' in data) {
          const { message: msg, ...rest } = data;
          return {
            success: true,
            message: msg || message,
            data: Object.keys(rest).length > 0 ? rest : null,
          };
        }

        return {
          success: true,
          message,
          data: responseData,
        };
      }),
    );
  }
}
