// The version /api/download serves. Change this together with the exe, and add its release notes in
// App.jsx. The page and public/version.json (made by vite.config.js) both come from here.
export const appVersion = '1.1.3';
export const releaseDate = '2026-12-29';

// Two to four short lines about this version. The app shows them when it finds an update, and they
// come first under "What's new" on the release notes page.
export const updateNotes = [
  "Playlists on a drive that isn't connected keep their songs, and Undo goes back 20 steps",
  "Songs that can't be played are skipped instead of stopping the music",
  'Use Euterpe entirely from the keyboard, and press F1 for the list of shortcuts'
];

export const versionFile = { version: appVersion, date: releaseDate, notes: updateNotes };
