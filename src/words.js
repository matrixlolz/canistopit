export const VERDICT = {
  yes: 'Yes, you can stop it',
  depends: "You can stop it if you don't use it",
  no: 'Leave it running',
};
export const SYSTEM = { windows: 'Windows', macos: 'macOS', linux: 'Linux' };
// Under "Where the real one is", for the entries that name a folder
export const notThere = (folder) => `${folder.some((f) => f.includes('*')) ? 'The * stands for a part that can differ, such as a version. ' : ''}If yours runs from another folder, it isn't the program that this answer is about.`;
export const LOOK = "To see where yours is, right-click it in Task Manager and choose Open file location. In the file's Properties, the Digital Signatures tab names who signed it, though many genuine Windows files have no such tab. The right folder isn't proof on its own.";
export const FAKE = 'Any program can use this name. The answer is about the genuine one.';
