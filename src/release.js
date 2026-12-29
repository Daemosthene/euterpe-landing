// The version /api/download serves. Change this together with the exe, and add its release notes in
// App.jsx. The page and public/version.json (made by vite.config.js) both come from here.
export const appVersion = '1.1.4';
export const releaseDate = '2026-12-29';

// One to four short lines about this version. The app shows them when it finds an update, and they
// come first under "What's new" on the release notes page.
export const updateNotes = [
  'The Shift+S, Shift+A, Shift+Q and Shift+W keys work again after you click a song or playlist'
];

export const versionFile = { version: appVersion, date: releaseDate, notes: updateNotes };
