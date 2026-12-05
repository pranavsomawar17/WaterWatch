import { EventEmitter } from 'node:events';

export interface NewIssueEventPayload {
  organizationId: string;
  issueId: string;
  issueCode: string;
  sourceCode: string;
  sourceName: string;
  communityName: string;
  category: string;
  priority: string;
  description?: string | null;
  reportedAt: string;
  reporterName?: string | null;
}

class WaterWatchEventBus extends EventEmitter {
  emitNewIssue(payload: NewIssueEventPayload) {
    this.emit('issue_created', payload);
  }
}

export const eventBus = new WaterWatchEventBus();
eventBus.setMaxListeners(200);
