export type System = 'windows' | 'macos' | 'linux';

export interface Entry {
  /** Stays the same while the entry's file keeps its name, such as "windows/print-spooler" */
  id: string;
  system: System;
  name: string;
  /** Names that a task manager shows */
  process: string[];
  /** Windows service name */
  service?: string;
  /** systemd units */
  units?: string[];
  /** Folders where the genuine file sits on Windows. "*" stands for any text inside one folder name, such as a version */
  folder?: string[];
  /** Other names that people use for it */
  aliases?: string[];
  what: string;
  /** "depends" means that you can stop it if you don't use what it provides */
  stop: 'yes' | 'depends' | 'no';
  if_stopped: string;
  try_first?: string;
  note?: string;
  /** Startup type of a Windows service */
  start?: 'auto' | 'delayed-auto' | 'demand';
  turn_off?: string[];
  turn_on?: string[];
  /** Please show at least one next to the answer */
  sources: { url: string; says: string }[];
  /** The day someone last compared the entry with its sources, as YYYY-MM-DD */
  checked: string;
  /** GitHub names of the people who wrote it and wanted to be named */
  by?: string[];
}

/** `run` is a command. Without one, `why` is the step itself, in words. */
export interface Step { run?: string; why: string }

export interface Steps {
  where?: string;
  before?: Step;
  off: Step[];
  on: Step[];
}

export const entries: Entry[];

/** Entries for a process or a service. The list is empty when there is none. */
export function lookup(name: string, options?: { system?: System }): Entry[];

/** How to turn it off and on again, or null when the answer is to leave it running. */
export function steps(entry: Entry): Steps | null;
