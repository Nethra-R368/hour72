// Saving on the device with IndexedDB. Records and undo history are written together, so a closed tab never leaves them apart.
import type { Doc, Op } from '../model/ops.ts';
import { isIssue } from '../model/types.ts';
import type { Issue } from '../model/types.ts';

export interface Saved { issues: Issue[]; lost: unknown[]; past: Op[]; future: Op[] }
export interface Disk { load(): Promise<Saved | null>; save(doc: Doc, touched: Iterable<string>): Promise<void> }

const answer = <T>(request: IDBRequest<T>) => new Promise<T>((ok, no) => { request.onsuccess = () => ok(request.result); request.onerror = () => no(request.error); });
const finished = (write: IDBTransaction) => new Promise<void>((ok, no) => { write.oncomplete = () => ok(); write.onerror = write.onabort = () => no(write.error); });

/** Broken records are set aside, not deleted: the rest opens and the person can download them. */
export function sort(records: unknown[]): Pick<Saved, 'issues' | 'lost'> {
  const issues = records.filter(isIssue);
  return { issues, lost: issues.length === records.length ? [] : records.filter((r) => !isIssue(r)) };
}

export async function openDisk(name = 'hour72'): Promise<Disk> {
  const request = indexedDB.open(name, 1);
  request.onupgradeneeded = () => { request.result.createObjectStore('issues', { keyPath: 'id' }); request.result.createObjectStore('meta'); };
  const db = await answer(request);
  let queue = Promise.resolve();
  return {
    async load() {
      const read = db.transaction(['issues', 'meta']);
      const [records, history] = await Promise.all([answer(read.objectStore('issues').getAll()), answer(read.objectStore('meta').get('history'))]);
      return history ? { ...sort(records), past: history.past, future: history.future } : null;
    },
    save(doc, touched) {
      const ids = [...touched];
      // One write at a time, in the order the changes were made.
      queue = queue.catch(() => {}).then(() => {
        const write = db.transaction(['issues', 'meta'], 'readwrite');
        for (const id of ids) { const issue = doc.issues.get(id); if (issue) write.objectStore('issues').put(issue); else write.objectStore('issues').delete(id); }
        write.objectStore('meta').put({ past: doc.past, future: doc.future }, 'history');
        return finished(write);
      });
      return queue;
    },
  };
}
