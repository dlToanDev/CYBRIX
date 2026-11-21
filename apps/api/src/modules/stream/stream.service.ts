import { Injectable } from '@nestjs/common';
import { Observable, Subject } from 'rxjs';

export type StreamEventType = 'station.updated' | 'seat.updated' | 'alert.created' | 'alert.updated';
export interface StreamEvent {
  type: StreamEventType;
  payload: object;
}

/** Bus realtime trong tiến trình (1 instance API). Chỉ publish SAU khi transaction đã commit. */
@Injectable()
export class StreamService {
  private readonly bus = new Subject<StreamEvent>();

  publish(type: StreamEventType, payload: object): void {
    this.bus.next({ type, payload });
  }

  events(): Observable<StreamEvent> {
    return this.bus.asObservable();
  }
}
