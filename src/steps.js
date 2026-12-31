// Writes the commands for a service. Contributors give its name, never a command, so a typo or a trick can't get in.

/** How to turn something off and on again. Returns null for entries that say to leave it running. */
export function steps(e) {
  if (e.stop === 'no') return null;
  if (e.service) {
    return {
      where: 'Run these in Terminal as an administrator.',
      before: { run: `sc.exe qc ${e.service}`, why: 'See how it starts now, and write down START_TYPE in case yours is unusual' },
      off: [
        { run: `sc.exe config ${e.service} start= disabled`, why: 'Keep it from starting again' },
        { run: `net stop ${e.service}`, why: 'Stop it now' },
      ],
      on: [
        { run: `sc.exe config ${e.service} start= ${e.start}`, why: 'Let it start as usual' },
        { run: `net start ${e.service}`, why: 'Start it now' },
      ],
    };
  }
  if (e.units) {
    const units = e.units.join(' ');
    return {
      where: 'Run these in a terminal. They are for systems that use systemd.',
      before: { run: `systemctl is-enabled ${units}`, why: 'See whether it is switched on now' },
      // "disable" isn't enough: another service can still start a disabled one, as cups-browsed does with cups at every boot.
      // "mask" blocks that, and it leaves the old setting in place, so "unmask" brings back exactly what was there.
      off: [{ run: `sudo systemctl mask --now ${units}`, why: 'Stop it and keep it from starting again' }],
      on: [
        { run: `sudo systemctl unmask ${units}`, why: 'Let it start as usual' },
        { run: `sudo systemctl start ${units}`, why: 'Start it now' },
      ],
    };
  }
  return { off: e.turn_off.map((why) => ({ why })), on: e.turn_on.map((why) => ({ why })) };
}
