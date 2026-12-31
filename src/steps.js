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
      before: { run: `systemctl is-enabled ${units}`, why: 'See what is switched on now, so that you can go back to it' },
      off: [{ run: `sudo systemctl disable --now ${units}`, why: 'Stop it and keep it from starting again' }],
      on: [{ run: `sudo systemctl enable --now ${units}`, why: 'Start it and let it start as usual' }],
    };
  }
  return { off: e.turn_off.map((why) => ({ why })), on: e.turn_on.map((why) => ({ why })) };
}
