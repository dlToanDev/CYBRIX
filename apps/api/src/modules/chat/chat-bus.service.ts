import { Injectable } from '@nestjs/common';
import { Subject } from 'rxjs';

/** Dedicated metadata-only bus. Never publish chat content on the floor-plan stream. */
@Injectable()
export class ChatBus {
  readonly changes = new Subject<{ sessionId: string }>();
  publish(sessionId: string) {
    this.changes.next({ sessionId });
  }
}
