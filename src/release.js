// The version /api/download serves. Change this together with the exe, and add its release notes in
// App.jsx. The page and public/version.json (made by vite.config.js) both come from here.
export const appVersion = '1.2.0';
export const releaseDate = '2026-12-29';

// One to four short lines about this version. The app shows them when it finds an update, and they
// come first under "What's new" on the release notes page.
export const updateNotes = [
  'Stats, sound, tags, covers and settings open in place of the song list instead of in windows of their own',
  'Clean titles: song names are shown without "(Official Video)", "[HD]" and the like',
  'Pro: new cover art in eleven looks, which moves with the beat of the song',
  'Pro: a larger equalizer, and ranked listening stats with covers'
];

export const versionFile = { version: appVersion, date: releaseDate, notes: updateNotes };
