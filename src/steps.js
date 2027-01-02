// Writes the commands for a service. Contributors give its name, never a command, so a typo or a trick can't get in.

// What Windows calls each startup type when you ask for it, next to the word that the command takes
const START_TYPE = { auto: 'AUTO_START', 'delayed-auto': 'AUTO_START (DELAYED)', demand: 'DEMAND_START' };

/** How to turn something off and on again. Returns null for entries that say to leave it running. */
export function steps(e) {
  if (e.stop === 'no') return null;
  if (e.service) {
    const [one, two] = Object.keys(START_TYPE).filter((k) => k !== e.start);
    return {
      where: 'Right-click the Start button and choose Terminal (Admin), or Windows PowerShell (Admin) on Windows 10. Say yes when Windows asks. Then paste one line at a time and press Enter.',
      before: { run: `sc.exe qc ${e.service}`, why: `See how it starts now, and write down START_TYPE. It is usually ${START_TYPE[e.start]}. DISABLED means that it is off already` },
      off: [
        { run: `sc.exe config ${e.service} start= disabled`, why: 'Keep it from starting again' },
        { run: `net stop ${e.service}`, why: 'Stop it now. If Windows asks about services that depend on it, press Y and Enter to stop those too' },
      ],
      on: [
        { run: `sc.exe config ${e.service} start= ${e.start}`, why: `Let it start as usual. If START_TYPE was ${START_TYPE[one]}, write ${one} in place of ${e.start}. If it was ${START_TYPE[two]}, write ${two}` },
        { run: `net start ${e.service}`, why: 'Start it now. Services that stopped with it come back when you restart the computer' },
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
