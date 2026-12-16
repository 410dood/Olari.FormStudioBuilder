// Saves the answers of one form section.
//
// The form is what counts: `latest` is what the user sees. `saved` is the last
// text the server confirmed. One save runs at a time; when the text changed
// while it ran, the next one follows after the same pause. Mendix tells a
// widget that an action ended, not whether it worked, so a save only counts
// when the date of the last save moved. An action that ended without that has
// failed: the text stays unsaved and is sent again.

export const PAUSE_MS = 1500; // save after this pause in typing
export const MAX_WAIT_MS = 5000; // and at the latest after this much typing
export const CHECK_MS = 2000; // how often a running save is looked at
export const LOST_MS = 60000; // a save without any answer for this long is lost
const RETRY_MS = [2000, 5000, 10000, 20000, 30000];

export interface SaverHost {
  /** Put this text into the Mendix attribute, call the save action once the
      attribute shows it, and report that with began().
      False when the page does not allow a save now. */
  send(text: string): boolean;
  /** Is the save action (about to be) running? */
  running(): boolean;
  /** Can the server be reached? Asked before a retry, so that an outage does
      not show one error message per attempt. */
  reachable(): Promise<boolean>;
  /** True once saving failed twice in a row, false when the text is stored.
      One failure is normal: a page that is being submitted skips the save. */
  onTrouble(trouble: boolean): void;
}

/** keep: the form stays as it is; accept: the server changed the answers. */
export type Incoming = "keep" | "accept";

export class AnswerSaver {
  latest = "";
  saved = "";
  private sending: string | null = null;
  private sentAt = 0;
  private stamp = 0;
  private written: string[] = [];
  private firstUnsavedAt = 0;
  private typedAt = 0;
  private failures = 0;
  private timer = 0;
  private closed = false;

  constructor(private host: SaverHost) {}

  get dirty(): boolean {
    return this.latest !== this.saved;
  }

  /** Not stored, and no save on its way. */
  get unsent(): boolean {
    return this.dirty && this.sending === null;
  }

  /** The answers as the server has them (document opened, or changed there). */
  load(text: string, stamp: number): void {
    this.latest = text;
    this.saved = text;
    this.stamp = Math.max(this.stamp, stamp);
    this.settle();
  }

  /** The user changed the answers. */
  write(text: string): void {
    if (text === this.latest) {
      return;
    }
    this.latest = text;
    this.written.push(text);
    if (!this.dirty && this.sending === null) {
      this.settle();
      return;
    }
    this.typedAt = Date.now();
    this.firstUnsavedAt = this.firstUnsavedAt || this.typedAt;
    if (this.sending === null && !this.failures) {
      this.planNext();
    }
  }

  /** The Mendix attribute shows a text that this form did not just write. */
  incoming(text: string, stamp: number, readOnly: boolean): Incoming {
    if (text === this.latest) {
      this.progress(stamp, text);
      return "keep";
    }
    if (!readOnly) {
      // an older text of our own: the answer to a save the user has typed past
      const own = this.written.includes(text);
      // the text that was stored before came back: the server changed nothing
      const notStored = this.dirty && text === this.saved;
      const typedPast = this.sending !== null && this.latest !== this.sending;
      if (own || notStored || typedPast) {
        this.progress(stamp, text);
        return "keep";
      }
    }
    this.load(text, stamp);
    return "accept";
  }

  /** The date of the last save may have moved. `shown` is the text the Mendix
      attribute has now. */
  progress(stamp: number, shown: string): void {
    if (stamp <= this.stamp) {
      return;
    }
    this.stamp = stamp;
    const at = this.written.lastIndexOf(shown);
    const sendingAt =
      this.sending === null ? -1 : this.written.lastIndexOf(this.sending);
    if (shown !== this.latest && shown !== this.sending && at < sendingAt) {
      // what is stored is older than what was sent
      if (at >= 0) {
        this.saved = shown; // by a document button; our own save still runs
      } else if (shown === this.saved) {
        this.failed();
      }
      return;
    }
    if (at > sendingAt && this.sending !== null) {
      this.sending = shown; // typed between the call and its departure
    }
    this.saved = this.sending ?? shown;
    this.settle();
    if (this.dirty) {
      this.planNext();
    }
  }

  /** The save action is called now, with this text. */
  began(text: string): void {
    if (this.sending !== null) {
      this.sending = text;
    }
  }

  /** The connection is back. */
  online(): void {
    if (this.dirty && this.failures) {
      this.plan(0);
    }
  }

  close(): void {
    this.closed = true;
    window.clearTimeout(this.timer);
  }

  private settle(): void {
    window.clearTimeout(this.timer);
    this.timer = 0;
    this.sending = null;
    this.firstUnsavedAt = this.dirty ? Date.now() : 0;
    this.written = this.dirty ? this.written.slice(-1) : [];
    if (this.failures) {
      this.failures = 0;
      this.host.onTrouble(false);
    }
  }

  private failed(): void {
    this.sending = null;
    this.failures += 1;
    if (this.failures > 1) {
      this.host.onTrouble(true);
    }
    this.plan(RETRY_MS[Math.min(this.failures, RETRY_MS.length) - 1]);
  }

  private planNext(): void {
    const due = Math.min(
      this.typedAt + PAUSE_MS,
      this.firstUnsavedAt + MAX_WAIT_MS
    );
    this.plan(Math.max(0, due - Date.now()));
  }

  private plan(ms: number): void {
    window.clearTimeout(this.timer);
    this.timer = window.setTimeout(() => void this.run(), ms);
  }

  private async run(): Promise<void> {
    if (this.failures && !(await this.host.reachable())) {
      if (!this.closed && this.dirty) {
        this.failed();
      }
      return;
    }
    if (this.closed || !this.dirty) {
      return;
    }
    this.sending = this.latest;
    this.sentAt = Date.now();
    this.watch();
    if (!this.host.send(this.latest)) {
      this.failed();
    }
  }

  /** Looks at the running save until it is confirmed (settle stops this). */
  private watch(): void {
    window.clearTimeout(this.timer);
    this.timer = window.setTimeout(() => {
      if (this.host.running() && Date.now() - this.sentAt < LOST_MS) {
        this.watch();
      } else {
        this.failed();
      }
    }, CHECK_MS);
  }
}
