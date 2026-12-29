import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
// The "pure" build adds Stripe's script to the page only when loadStripe is called.
import { loadStripe } from '@stripe/stripe-js/pure';
import Aurora from './blocks/Backgrounds/Aurora/Aurora';
import { appVersion, releaseDate, updateNotes } from './release';
import './App.css';

const releaseNotesRoute = '#releases';
const checkoutRoute = '#checkout';
const checkoutSuccessRoute = '#checkout/success';
const privacyRoute = '#privacy';
const termsRoute = '#terms';
const lostKeyRoute = '#lost-key';
const supportEmail = 'support@euterpeapp.com';
const publisherName = 'Euterpe Project';
// Display price only. Checkout charges whatever Stripe price STRIPE_PRICE_ID points to.
const price = '$4.99';
// Turn this off while the site cannot send email (see api/resend-key.js). It hides every mention of
// email delivery, the "Lost your key?" page and the links to it.
const keyEmailsEnabled = true;
// Euterpe looks for a file with exactly this name next to Euterpe.exe.
const keyFileName = 'Euterpe-Pro-key.txt';
// The version itself is in release.js, which also makes version.json.
const appReleaseDate = new Date(`${releaseDate}T00:00:00Z`).toLocaleDateString('en-US', {
  dateStyle: 'long',
  timeZone: 'UTC'
});
// Free download of the same exe; a Pro licence key unlocks Pro in it (see api/download.js).
const freeDownloadHref = '/api/download';
const pricingRoute = '#pricing';
// Screenshots are rendered from the real app at 1x/2x/3x (see promo/site-screenshots in the app repo)
// so the browser can pick a sharp file for any screen density and for the full-size viewer.
const heroImages = [
  { name: 'now-playing', alt: 'Now Playing: playlists, cover art, playback controls and track search' },
  { name: 'lyrics', alt: 'Lyrics view, with lyrics saved for offline listening' },
  { name: 'downloader', alt: 'Downloader: paste a link and choose MP3 or original audio' }
];
const screenshotWidth = 1002;
const screenshotHeight = 582;
const screenshotSrc = (name) => `/screenshots/${name}.webp`;
const screenshotSrcSet = (name) =>
  `/screenshots/${name}.webp ${screenshotWidth}w, /screenshots/${name}@2x.webp ${screenshotWidth * 2}w, ` +
  `/screenshots/${name}@3x.webp ${screenshotWidth * 3}w`;
const stripePublishableKey = import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY;
// Stripe's script sets cookies, so it is loaded when someone starts checkout, never while they browse.
let stripePromise = null;
function getStripe() {
  if (!stripePromise) {
    stripePromise = loadStripe(stripePublishableKey).catch((error) => {
      stripePromise = null; // let the next click try again
      throw error;
    });
  }
  return stripePromise;
}

const heroBenefits = [
  { icon: 'library', label: 'Local library first' },
  { icon: 'bolt', label: 'Fast and responsive' },
  { icon: 'shield', label: 'Private by design' },
  { icon: 'windows', label: 'Built for Windows' }
];

const whyCards = [
  {
    icon: 'shield',
    title: 'Free to download',
    description: `Download Euterpe free, with no card and no sign-up. Euterpe Pro is ${price} once if you want more. No subscription.`
  },
  {
    icon: 'library',
    title: 'Your files, your drive',
    description: 'Euterpe plays the music in your own folders and keeps working offline.'
  },
  {
    icon: 'bolt',
    title: 'No account, no ads',
    description: 'Nothing to sign up for and no analytics. It goes online only for lyrics, your downloads and, if you turn it on, a daily update check.'
  },
  {
    icon: 'playlist',
    title: 'Ready in a minute',
    description: 'Add a music folder and it becomes a playlist. Your existing collection is ready to play.'
  }
];

// The three showcase rows reuse the hero screenshots (index into heroImages).
const featureRows = [
  {
    image: 0,
    eyebrow: 'Playlists',
    title: 'Playlists that keep up with you',
    description:
      'Every folder you add becomes a playlist. Drag to reorder, move songs between playlists, copy and paste with Ctrl+C and Ctrl+V, and undo with Ctrl+Z.',
    points: [
      'Shuffle remembers its history, so Previous really goes back',
      'Sort A-Z, Z-A, oldest or newest, and search one playlist or all of them',
      'Refresh picks up new files without losing your custom order'
    ]
  },
  {
    image: 1,
    eyebrow: 'Lyrics',
    title: 'Lyrics that stay with your music',
    description:
      'Euterpe finds lyrics for the song that is playing and saves the ones that match, so they are there next time, even offline.',
    points: [
      'Checks more than one lyrics source for a better match',
      'Search inside the lyrics with Ctrl+F and adjust the text size',
      'Override the artist name when a lookup misses'
    ]
  },
  {
    image: 2,
    eyebrow: 'Downloader',
    title: 'Add new music without leaving the app',
    description:
      'Paste a link to a song or a whole playlist, choose MP3 or the original audio, and pick the folder it goes to.',
    points: [
      'Paste several links at once',
      'See progress for every file while you keep listening',
      'Save straight into a playlist folder'
    ]
  }
];

const freeFeatures = [
  'Folder playlists with drag-and-drop, sorting, search and undo',
  'Lyrics view with offline saving',
  'Built-in downloader for songs and playlists',
  'Plays MP3, FLAC, OGG and WAV',
  'Keyboard shortcuts for everything',
  'No time limit, no ads, no account'
];

const proFeatures = [
  'M4A/AAC, Apple Lossless (ALAC), Opus and WMA',
  'Gapless playback, crossfade and a 10-band equalizer',
  'Mini player that stays on top',
  'Six themes and accent colours, including one taken from the cover art',
  'Smart playlists and listening stats',
  'Tag editing, title clean-up, and generated cover art that moves with the beat'
];

const keyboardShortcuts = [
  { label: 'Play / pause', keys: ['Space'] },
  { label: 'Next song', keys: ['Shift', 'S'] },
  { label: 'Previous song', keys: ['Shift', 'A'] },
  { label: 'Volume up / down', keys: ['Shift', 'W / Q'] },
  { label: 'Shuffle', keys: ['Ctrl', 'Shift', 'S'] },
  { label: 'Mini player (Pro)', keys: ['Ctrl', 'Shift', 'E'] },
  { label: 'Search', keys: ['Ctrl', 'F'] },
  { label: 'Copy / paste songs', keys: ['Ctrl', 'C / V'] },
  { label: 'Undo', keys: ['Ctrl', 'Z'] },
  { label: 'Rename song', keys: ['F2'] }
];

const releaseHighlights = [
  // The same lines the app shows when it finds this version.
  ...updateNotes.map((note) => `New in ${appVersion}: ${note[0].toLowerCase()}${note.slice(1)}`),
  'New in 1.1.3: playlists on a drive that isn\'t connected keep their songs, and Undo goes back 20 steps',
  'New in 1.1.3: songs that can\'t be played are skipped instead of stopping the music',
  'New in 1.1.3: use Euterpe entirely from the keyboard, and press F1 for the list of shortcuts',
  'New in 1.1.2: Next and Previous stay quick when you press them several times in a row',
  'New in 1.1.1: with the cover-art accent, colours blend into the next song\'s, in step with the crossfade',
  'Euterpe Pro: more formats, gapless playback, crossfade and a 10-band equalizer',
  'A mini player that stays on top (Pro)',
  'Media keys and the Windows media panel now control Euterpe',
  'Next and Previous start the next song in well under a tenth of a second',
  'Stability fixes: no more freezes when audio devices change, and far less memory'
];

const releaseSections = [
  {
    title: 'New in 1.2.0',
    items: [
      'Clean titles: song names are shown without "(Official Video)", "[HD]", video ids and the like. Only what you see changes, and the switch is above the song list',
      'Listening stats, sound, appearance, tags, cover art, smart playlists, renaming and keyboard shortcuts open in place of the song list instead of in windows of their own. The back button or Esc returns to your songs',
      'Music and shortcuts keep working beside them, also while covers or tags are being saved',
      'The playing song\'s cover is a true square with nothing cut off',
      'Messages are a line in the top bar, with an Undo you can click',
      'When some songs couldn\'t be changed or moved, the full list is shown'
    ]
  },
  {
    title: 'New for Pro in 1.2.0',
    items: [
      'Generated cover art is new: eleven very different looks, and "Surprise me" picks one for each album or song',
      'Generated covers move with the beat, and come to rest when you pause. Choose how much, or switch it off, under Cover motion on the Appearance page. Covers made before 1.2.0 move once they are generated again',
      'Clean up titles changes the files\' title tags and names, with a preview to pick from',
      'Equalizer: larger sliders on the curve they make, "Custom" brings back your own settings, and a double-click sets a band to 0',
      'Listening stats rank your top songs, artists and albums, with covers, and count songs as you play them'
    ]
  },
  {
    title: 'Fixed in 1.1.4',
    items: [
      'Shift+S, Shift+A, Shift+Q and Shift+W control playback again after you click a song or playlist. In 1.1.3 they jumped to a name in the list instead'
    ]
  },
  {
    title: 'Playlists and files in 1.1.3',
    items: [
      'A playlist on a drive that isn\'t connected keeps its songs, greyed out until the drive is back',
      'Undo (Ctrl+Z) goes back 20 steps, one change at a time, and also covers removing, sorting, reordering and renaming',
      'Refresh finds songs in subfolders and keeps songs that came from other folders',
      'Playlists and settings are backed up every day, and a damaged file is never overwritten',
      'Deleting always uses the Recycle Bin and only moves the playlist\'s own songs',
      'Editing tags (Pro) checks that the audio is unchanged before it replaces a song'
    ]
  },
  {
    title: 'Playback in 1.1.3',
    items: [
      'Songs that can\'t be played are skipped, with a note, instead of stopping playback',
      'Damaged files that could freeze or crash Euterpe are recognised and skipped',
      'Euterpe opens without an audio device, and Pro carries on when headphones or speakers come back',
      'Pro: no gap between MP3s, faster seeking in long songs, much less memory, and no distortion from loud crossfades or equalizer settings',
      'Pro: the mini player no longer hides when an ordinary window is in front while something is full screen on another monitor'
    ]
  },
  {
    title: 'Downloader and lyrics in 1.1.3',
    items: [
      'Downloads can be cancelled, never overwrite a file, and count as done only when they are',
      'Pasted cookies are forgotten when Euterpe closes unless you choose to keep them, and are then encrypted',
      'Cookies that aren\'t in cookies.txt format are reported and not used',
      'Lyrics must match the title, artist and length; a best guess is labelled and not saved',
      'Closing Euterpe during a download no longer crashes',
      'The downloader, lyrics and update check are only in the download from this site, not in the Microsoft Store edition'
    ]
  },
  {
    title: 'Also new in 1.1.3',
    items: [
      'Optional update check: if you agree, Euterpe looks for a new version once a day and tells you. You choose whether to download it',
      'Pro: keep the key file from your purchase next to Euterpe.exe, and Pro is on when you open it',
      ...(keyEmailsEnabled
        ? ['Pro: your licence key also comes by email, and "Lost your key?" on this site sends it again']
        : []),
      'Keyboard use throughout: Space and Enter press the focused button, Delete takes a song off the playlist, typing jumps to a name, and F1 lists the shortcuts',
      'Readable contrast in every theme, support for Windows high contrast, and names for screen readers',
      'Euterpe remembers its window size and position, and the side panels fold away in narrow windows',
      'A start screen for new users and a larger search box',
      'Large libraries open faster: 50,000 songs in under 2 seconds instead of 9'
    ]
  },
  {
    title: 'Fixed in 1.1.2',
    items: [
      'Next and Previous no longer lag when pressed several times in a row: a quick run of presses moves through the list at once and starts the song you stop on',
      'Pressing Next just after a song starts no longer waits for the following song to load',
      'With the cover-art accent (Pro), the colours change once you stop skipping, instead of for every song you pass',
      'Large cover art no longer slows down changing songs'
    ]
  },
  {
    title: 'New in 1.1.1',
    items: [
      'With the cover-art accent (Pro), the colours blend into the next song\'s instead of switching at once: over the crossfade when songs crossfade, otherwise in under half a second',
      'The blend stays vivid all the way, and it follows Windows\' Animation effects setting',
      'In the track list, the selected song and the playing song are clean rectangles, and the playing song\'s accent bar runs the full height of its row'
    ]
  },
  {
    title: 'New for everyone in 1.1.0',
    items: [
      'Media keys work while Euterpe is in the background, and Windows shows the song, cover and controls in its media panel',
      'Moving a song by hand turns shuffle off, so the list plays in the order you set',
      'Opening Euterpe while it is already running brings the open window to the front'
    ]
  },
  {
    title: 'New in Euterpe Pro 1.1.0',
    items: [
      'Plays M4A/AAC, Apple Lossless (ALAC), Opus and WMA as well as MP3, FLAC, OGG and WAV',
      'Gapless playback, crossfade of up to 12 seconds, and a 10-band equalizer with presets',
      'Mini player: always on top, snaps to screen edges, and Ctrl+Shift+E switches to it and back',
      'Six themes and accent colours, including one taken from the playing song\'s cover art',
      'Smart playlists, listening stats, tag editing, rename from tags and a cover art generator'
    ]
  },
  {
    title: 'Fixes in 1.1.0',
    items: [
      'Euterpe no longer freezes when Bluetooth headphones connect or speakers go to sleep',
      'Starts at about 130 MB of memory instead of up to 1 GB on PCs with many CPU threads',
      'Skipping through songs is faster, and the song no longer stutters while you drag tracks into a new order',
      'The mini player only hides behind a full-screen app on its own monitor'
    ]
  },
  {
    title: 'Good to know',
    items: [
      'Pro unlocks in the free app with a licence key: no reinstall',
      'Saving downloads as MP3 needs FFmpeg, a free tool, installed on your PC',
      'Your settings and playlists are stored in the .euterpe folder in your user profile and carry over to new versions'
    ]
  }
];

const installSteps = [
  'Download Euterpe.exe from this site. It is free: no payment and no account.',
  'Run Euterpe.exe. There is nothing to install.',
  'Click Add Folder and pick a folder of music. It becomes your first playlist.',
  `Optional: buy Euterpe Pro (${price}, one time), then click Upgrade to Pro in the app and paste your licence key.`
];

const privacySummaryCards = [
  {
    eyebrow: 'Support',
    title: supportEmail,
    description: 'Use this address for billing questions, privacy requests, or download help.'
  },
  {
    eyebrow: 'Data use',
    title: 'Purchases, support and basic counts',
    description: 'Purchase details are used to verify payment, deliver access, and respond to support. We also count page views and downloads.'
  },
  {
    eyebrow: 'Retention',
    title: 'Minimal retention',
    description: 'We keep only the purchase records needed for fulfillment, support, and abuse prevention.'
  }
];

const privacySections = [
  {
    title: 'Information we collect (website and Windows checkout)',
    items: [
      'The email address you enter at checkout so we can complete purchase and support follow-up.',
      'Card and billing details are entered into Stripe’s checkout and handled under Stripe’s privacy policy. We never see your full card number.',
      'Stripe session and payment status data needed to verify your purchase and issue your licence key.',
      ...(keyEmailsEnabled
        ? [
            'When you buy Euterpe Pro, or ask us to send your key again, we email your licence key to the address used at checkout. The email is sent through Resend, an email provider, which receives that address and the key. We send it only for a purchase or when asked, never as a newsletter.'
          ]
        : []),
      'Downloading Euterpe is free and asks for no personal information. We count each download with its time, country, the site or campaign it came from, and whether it looked automated. The count does not include your IP address. Basic server logs of download requests help us troubleshoot failures.',
      'The website counts page views with Vercel Web Analytics: the page visited, the site that linked to it, and the country, browser and device type. It uses no cookies and does not identify you.',
      'If you start checkout, Stripe’s script is loaded and sets cookies (such as __stripe_mid and __stripe_sid) to prevent fraud. It is not loaded while you only browse.'
    ]
  },
  {
    title: 'How we use information',
    items: [
      `To create the checkout session, verify payment, and show${keyEmailsEnabled ? ' and email' : ''} your Euterpe Pro licence key.`,
      'To respond to support questions and billing requests.',
      'To spot repeated failed downloads and keep the download working.',
      'To see how many people visit and download, and which sites and campaigns they come from.'
    ]
  },
  {
    title: 'Retention and security',
    items: [
      'Download links are short-lived and expire two minutes after they are created.',
      'Payment and fulfillment checks are kept to the minimum needed for support and auditability.',
      'We do not use this information for advertising or newsletter tracking.'
    ]
  },
  {
    title: 'Euterpe for Windows, downloaded from this site',
    items: [
      'This section is about the Windows download from euterpeapp.com, free or with Euterpe Pro. The Microsoft Store edition has its own section below.',
      'The app has no account, analytics, advertising, or tracking. It goes online only to look up lyrics, to run downloads you start and, if you agree to it, to check for updates.',
      'Update check: this is off until you agree to it, and you can turn it off again at any time. While it is on, the app fetches a small file from this site once a day to see whether there is a new version. Like any visit, that shows our web host your IP address, along with the version of the app. Nothing else is sent. Versions before 1.1.3 have no update check.',
      'Lyrics: while the Lyrics tab is open, the app looks up the song that is playing if its lyrics are not saved yet, or if you refresh them. It sends the artist and title, or words from the file name, to LRCLIB (lrclib.net) and, if needed, to lyrics.ovh. Like any website, they can see your IP address, along with the name and version of the app. Your music files are never sent. If you do not open the Lyrics tab, nothing is looked up.',
      'Lyrics that match are saved on your PC, normally in a .euterpe_lyrics folder next to your music.',
      'Downloader: when you start a download, the app uses the open-source tool yt-dlp on your PC to connect directly to the site you linked to, such as YouTube, and to the servers that deliver its files. They can see your IP address and handle the request under their own privacy policies. Your links and downloads do not pass through us.',
      'Cookies you add for the downloader are used only for your downloads. Pasted cookies are forgotten when the app closes unless you choose to remember them; they are then encrypted for your Windows account. If you choose a cookies file, the app remembers where it is. This describes version 1.1.3; earlier versions saved pasted cookies without encryption.',
      'Your playlists, settings, listening history, logs, and licence key are stored in the .euterpe folder in your Windows user profile and are never uploaded. Delete that folder to remove them.',
      'Your Euterpe Pro licence key contains the email address you used at checkout, so anyone you give the key to can read it. The same goes for the key file, Euterpe-Pro-key.txt. The app checks the key on your PC, without going online.'
    ]
  },
  {
    title: 'Euterpe for iOS and Android (not available yet)',
    items: [
      'The mobile app is not available yet. This section describes how it is planned to work, and will apply when the app is released.',
      'The mobile app will not collect, store, or share any personal information with us. It will have no account, sign-in, analytics, advertising, or tracking.',
      'Songs and folders you import will be copied into the app’s private storage on your device. Your library, playlists, cover art, and settings will stay on your device and will not be uploaded.',
      'The app will not connect to our servers or any other online service, so it will play your music fully offline.',
      'Unlike the Windows download from this site, the mobile app will have no lyrics feature, so it will not send song titles or artist names to lyrics services such as LRCLIB or lyrics.ovh.',
      'The app will read only the files and folders you choose in your phone’s file picker. It will use background audio only to keep playing your music when the screen is off.',
      'Purchases will be handled entirely by the Apple App Store or Google Play under their own privacy policies. We will not see your payment details; the stores may share sales totals and, if you opt in to sharing diagnostics with them, anonymous crash reports with us.',
      'Deleting the app will remove everything it stored on your device.'
    ]
  },
  {
    title: 'Euterpe from the Microsoft Store',
    items: [
      'The Microsoft Store edition plays music from folders you choose. It has no lyrics lookup, no downloader and no update check, and it does not connect to the internet.',
      'It does not collect, store, or share any personal information with us. It has no account, analytics, advertising, or tracking.',
      'Your playlists and settings are stored in the .euterpe folder in your Windows user profile. Uninstalling the app leaves that folder in place; delete it to remove your playlists and settings too.',
      'Purchases, refunds, and receipts for the app are handled by Microsoft under its own privacy policy. We never see your payment details.',
      'Euterpe Pro is an optional extra bought on this site and paid through Stripe. The sections above about purchases and licence keys apply to it.'
    ]
  },
  {
    title: 'Contact',
    items: [
      `Privacy or billing questions: ${supportEmail}`,
      `Publisher identity: ${publisherName}`,
      'See the Terms page for refund and licensing details.'
    ]
  }
];

const termsSummaryCards = [
  {
    eyebrow: 'License',
    title: 'Free download, Pro once',
    description: `Euterpe for Windows is free. Euterpe Pro is a ${price} one-time purchase for one Windows PC. No subscription.`
  },
  {
    eyebrow: 'Refunds',
    title: 'By email, or through Microsoft',
    description: 'Windows download: email the support inbox with your order details. Microsoft Store edition: request a refund from Microsoft.'
  },
  {
    eyebrow: 'Publisher',
    title: publisherName,
    description: `Questions about your purchase go to ${supportEmail}.`
  }
];

const termsSections = [
  {
    title: 'License and purchase (Windows)',
    items: [
      'Euterpe for Windows is free to download and use, with no time limit.',
      'Buying Euterpe Pro gives you a licence key that unlocks the Pro features in the Windows app, for a single Windows device.',
      'This is a one-time purchase, not a subscription.',
      'The release notes describe what each version includes.'
    ]
  },
  {
    title: 'Refund policy (Windows)',
    items: [
      `Refund and billing review requests should be sent to ${supportEmail}.`,
      'Include the checkout email address and any relevant session details so we can verify the purchase quickly.',
      'We review requests in good faith and respond through the support inbox.'
    ]
  },
  {
    title: 'Acceptable use (Windows download)',
    items: [
      'Do not share your Euterpe Pro licence key publicly.',
      'Use your licence key only on the device covered by the purchase.',
      'Do not try to get around the licence check.'
    ]
  },
  {
    title: 'Euterpe for iOS and Android (not available yet)',
    items: [
      'The mobile app is not available yet, and there is nothing to buy or download. The terms in this section will apply when it is released.',
      'The mobile app will be sold through Google Play and the Apple App Store as a one-time purchase, with no subscriptions or in-app purchases.',
      'Your purchase will be tied to the store account you buy it with, and you will be able to install the app on your devices under that store\u2019s rules for purchased apps.',
      'Payment, refunds and receipts will be handled by the store you buy from, under its refund policy. You will request a refund from Google Play or Apple directly.',
      'Euterpe plays music you already have. You will be responsible for having the right to use the files you import. The app will not provide, sell or stream music.',
      'Updates will be delivered through the app store. Euterpe Pro for Windows does not include the mobile app, which will be a separate purchase.'
    ]
  },
  {
    title: 'Euterpe from the Microsoft Store',
    items: [
      'The Microsoft Store edition is sold by Microsoft as a one-time purchase and is installed and updated through the Store.',
      'Refunds for Store purchases are handled by Microsoft under its refund policy.',
      'The Store edition does not include the lyrics view, the downloader or the update check found in the free Windows download on this site. Euterpe Pro for Windows and the Store edition are separate purchases.',
      `For help with the app itself, contact ${supportEmail}.`
    ]
  },
  {
    title: 'Support and notices',
    items: [
      `Support email: ${supportEmail}`,
      `Publisher: ${publisherName}`,
      'If the Terms page changes in a future release, the latest version will be linked from the footer.'
    ]
  }
];

function getRouteFromHash() {
  if (typeof window === 'undefined') {
    return 'home';
  }

  const [hashPath] = window.location.hash.split('?');

  if (hashPath === releaseNotesRoute) {
    return 'releases';
  }

  if (hashPath === privacyRoute) {
    return 'privacy';
  }

  if (hashPath === termsRoute) {
    return 'terms';
  }

  if (hashPath === checkoutRoute || hashPath === checkoutSuccessRoute) {
    return 'checkout';
  }

  if (keyEmailsEnabled && hashPath === lostKeyRoute) {
    return 'lost-key';
  }

  return 'home';
}

function App() {
  const totalHeroSlides = heroImages.length;
  const heroRepeatCount = 9;
  const heroMiddleRepeatBlock = Math.floor(heroRepeatCount / 2);
  const loopedHeroImages = Array.from({ length: heroRepeatCount }, () => heroImages).flat();
  const normalizeHeroIndex = (index) => ((index % totalHeroSlides) + totalHeroSlides) % totalHeroSlides;

  const [menuOpen, setMenuOpen] = useState(false);
  const [route, setRoute] = useState(getRouteFromHash());
  const [activeHeroSlide, setActiveHeroSlide] = useState(heroMiddleRepeatBlock * totalHeroSlides);
  const [isHeroDragging, setIsHeroDragging] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState(null);
  const [isHeroLoopResetting, setIsHeroLoopResetting] = useState(false);
  const [heroDragOffsetPx, setHeroDragOffsetPx] = useState(0);
  const heroViewportRef = useRef(null);
  const heroCarouselRef = useRef(null);
  const heroDragStateRef = useRef({
    pointerId: null,
    startX: 0,
    startY: 0,
    startTime: 0,
    lastX: 0,
    lastY: 0,
    moved: false
  });

  const shiftHeroSlide = (delta) => {
    setActiveHeroSlide((current) => current + delta);
  };

  const goToHeroSlide = (targetIndex) => {
    const normalizedCurrent = normalizeHeroIndex(activeHeroSlide);
    const normalizedTarget = normalizeHeroIndex(targetIndex);
    const forwardDistance = (normalizedTarget - normalizedCurrent + totalHeroSlides) % totalHeroSlides;
    const backwardDistance = forwardDistance - totalHeroSlides;
    const delta = Math.abs(forwardDistance) <= Math.abs(backwardDistance) ? forwardDistance : backwardDistance;

    if (delta !== 0) {
      shiftHeroSlide(delta);
    }
  };

  const handleHeroPointerDown = (event) => {
    const viewport = heroViewportRef.current;
    if (!viewport) {
      return;
    }

    viewport.setPointerCapture(event.pointerId);
    heroDragStateRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      startTime: performance.now(),
      lastX: event.clientX,
      lastY: event.clientY,
      moved: false
    };
    setIsHeroDragging(true);
    setHeroDragOffsetPx(0);
  };

  const handleHeroPointerMove = (event) => {
    const dragState = heroDragStateRef.current;
    if (!isHeroDragging || dragState.pointerId !== event.pointerId) {
      return;
    }

    const deltaX = event.clientX - dragState.startX;
    const deltaY = event.clientY - dragState.startY;
    const pointerTravel = Math.hypot(deltaX, deltaY);

    if (pointerTravel > 3) {
      dragState.moved = true;
    }

    dragState.lastX = event.clientX;
    dragState.lastY = event.clientY;
    setHeroDragOffsetPx(deltaX);
  };

  const finishHeroDrag = (event, { allowTapToggle = true } = {}) => {
    const dragState = heroDragStateRef.current;
    if (dragState.pointerId !== event.pointerId) {
      return;
    }

    const viewport = heroViewportRef.current;
    if (!viewport) {
      return;
    }

    const deltaX = dragState.lastX - dragState.startX;
    const deltaY = dragState.lastY - dragState.startY;
    const threshold = Math.max(60, viewport.clientWidth * 0.12);
    const shouldShiftSlide = Math.abs(deltaX) >= threshold;
    const pointerTravel = Math.hypot(deltaX, deltaY);
    const gestureDurationMs = performance.now() - dragState.startTime;
    const isTapGesture = !shouldShiftSlide && pointerTravel <= 8 && gestureDurationMs <= 350;

    if (shouldShiftSlide) {
      if (deltaX < 0) {
        shiftHeroSlide(1);
      } else {
        shiftHeroSlide(-1);
      }
    }

    if (allowTapToggle && isTapGesture) {
      // Tapping the centred screenshot opens it full size; tapping a side one brings it to the centre.
      const tappedSlide = document
        .elementFromPoint(dragState.lastX, dragState.lastY)
        ?.closest('[data-slide-index]');
      if (tappedSlide && viewport.contains(tappedSlide)) {
        const tappedIndex = Number(tappedSlide.dataset.slideIndex);
        if (tappedIndex === activeHeroSlide) {
          setLightboxIndex(normalizeHeroIndex(tappedIndex));
        } else {
          shiftHeroSlide(tappedIndex - activeHeroSlide);
        }
      }
    }

    viewport.releasePointerCapture(event.pointerId);
    heroDragStateRef.current = {
      pointerId: null,
      startX: 0,
      startY: 0,
      startTime: 0,
      lastX: 0,
      lastY: 0,
      moved: false
    };
    setIsHeroDragging(false);
    setHeroDragOffsetPx(0);
  };

  const handleHeroPointerUp = (event) => {
    finishHeroDrag(event);
  };

  const handleHeroPointerCancel = (event) => {
    finishHeroDrag(event, { allowTapToggle: false });
  };

  const handleHeroKeyDown = (event) => {
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      shiftHeroSlide(1);
    }

    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      shiftHeroSlide(-1);
    }

    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      setLightboxIndex(normalizeHeroIndex(activeHeroSlide));
    }
  };

  const closeLightbox = () => {
    setLightboxIndex(null);
    heroCarouselRef.current?.focus({ preventScroll: true });
  };

  const stepLightbox = (delta) => {
    setLightboxIndex((current) => (current === null ? current : normalizeHeroIndex(current + delta)));
    shiftHeroSlide(delta);
  };

  const handleHeroTrackTransitionEnd = () => {
    if (isHeroDragging || isHeroLoopResetting) {
      return;
    }

    const leftGuardIndex = totalHeroSlides;
    const rightGuardIndex = loopedHeroImages.length - totalHeroSlides - 1;

    if (activeHeroSlide <= leftGuardIndex || activeHeroSlide >= rightGuardIndex) {
      const resetTarget = heroMiddleRepeatBlock * totalHeroSlides + normalizeHeroIndex(activeHeroSlide);
      if (resetTarget === activeHeroSlide) {
        return;
      }

      setIsHeroLoopResetting(true);
      setActiveHeroSlide(resetTarget);

      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          setIsHeroLoopResetting(false);
        });
      });
    }
  };

  const [heroViewportWidth, setHeroViewportWidth] = useState(0);

  useEffect(() => {
    const viewport = heroViewportRef.current;
    if (!viewport || typeof ResizeObserver === 'undefined') {
      return undefined;
    }
    const observer = new ResizeObserver(() => setHeroViewportWidth(viewport.clientWidth));
    observer.observe(viewport);
    setHeroViewportWidth(viewport.clientWidth);
    return () => observer.disconnect();
  }, [route]);
  // Same breakpoint as the CSS (max-width: 760px) media query, measured on the window.
  const isNarrowHeroViewport = heroViewportWidth > 0 && typeof window !== 'undefined' && window.innerWidth <= 760;
  const heroSlideWidthPct = isNarrowHeroViewport ? 84 : 62;
  const heroSlideGapPct = isNarrowHeroViewport ? 2 : 2.5;
  const heroSlideStepPct = heroSlideWidthPct + heroSlideGapPct;
  const heroSlideOffsetPct = (100 - heroSlideWidthPct) / 2;
  const heroSideAngle = isNarrowHeroViewport ? 18 : 30;
  const normalizedActiveHeroSlide = normalizeHeroIndex(activeHeroSlide);

  const baseHeroTranslatePct = heroSlideOffsetPct - activeHeroSlide * heroSlideStepPct;
  const liveDragTranslatePct = heroViewportWidth
    ? (heroDragOffsetPx / heroViewportWidth) * 100
    : 0;
  const heroCenterFloatIndex = activeHeroSlide - liveDragTranslatePct / heroSlideStepPct;
  // Whole-pixel offsets keep the resting screenshot on the pixel grid, so it isn't resampled soft.
  const heroTrackTransform = heroViewportWidth
    ? `translateX(${Math.round(((baseHeroTranslatePct + liveDragTranslatePct) / 100) * heroViewportWidth)}px)`
    : `translateX(${baseHeroTranslatePct + liveDragTranslatePct}%)`;

  useEffect(() => {
    const handleHashChange = () => {
      setRoute(getRouteFromHash());
      setMenuOpen(false);
    };

    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  useEffect(() => {
    if (route === 'releases') {
      document.title = 'Euterpe | Release Notes';
    } else if (route === 'privacy') {
      document.title = 'Euterpe | Privacy Policy';
    } else if (route === 'terms') {
      document.title = 'Euterpe | Terms';
    } else if (route === 'checkout') {
      document.title = 'Euterpe | Checkout';
    } else if (route === 'lost-key') {
      document.title = 'Euterpe | Lost your key?';
    } else {
      document.title = 'Euterpe | Music Player';
    }

    // Links from other pages (/#pricing) point at a section that did not exist when the browser
    // first looked for it, so go there once the page has been drawn.
    const id = window.location.hash.slice(1);
    const section = route === 'home' && /^[\w-]+$/.test(id) ? document.getElementById(id) : null;
    if (section) {
      section.scrollIntoView();
    } else {
      window.scrollTo(0, 0);
    }
  }, [route]);

  if (route === 'releases') {
    return (
      <div className="landing-page releases-page">
        <ReleaseHeader checkoutRoute={checkoutRoute} />
        <main className="release-notes-shell">
          <section className="section release-hero">
            <div className="container release-hero-grid">
              <div className="release-hero-copy">
                <p className="eyebrow">Release notes</p>
                <h1>Euterpe v{appVersion}</h1>
                <p>
                  1.2.0 brings everything into one window: stats, sound, tags and settings open in place of the song list. Song titles are
                  cleaner, and with Pro, generated covers move with the music. These notes are for the Windows download from this
                  site; the Microsoft Store edition is updated separately, through the Store.
                </p>
                <div className="hero-actions release-actions">
                  <a className="btn btn-primary" href={freeDownloadHref}>
                    Download free for Windows
                  </a>
                  <a className="btn btn-secondary" href={checkoutRoute}>
                    Get Euterpe Pro, {price}
                  </a>
                </div>
              </div>

              <div className="release-hero-panel" aria-label="Release summary">
                <div className="release-summary-card">
                  <span>Version</span>
                  <strong>{appVersion}</strong>
                  <p>Released {appReleaseDate}, with everything from 1.1.4, 1.1.3, 1.1.2, 1.1.1 and 1.1.0 below.</p>
                </div>
                <div className="release-summary-card muted">
                  <span>Requirements</span>
                  <strong>Windows 10 or newer, 64-bit</strong>
                  <p>Free to download, no account needed. Euterpe Pro is {price} once and unlocks with a licence key.</p>
                </div>
              </div>
            </div>
          </section>

          <section className="section release-highlights-section">
            <div className="container">
              <div className="section-title-wrap">
                <h2>What's new</h2>
              </div>
              <div className="release-highlight-grid">
                {releaseHighlights.map((item) => (
                  <article key={item} className="release-highlight-card">
                    <span />
                    <p>{item}</p>
                  </article>
                ))}
              </div>
            </div>
          </section>

          <section className="section release-sections-section">
            <div className="container release-section-grid">
              {releaseSections.map((section) => (
                <article key={section.title} className="release-section-card">
                  <h2>{section.title}</h2>
                  <ul>
                    {section.items.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </article>
              ))}
            </div>
          </section>

          <section className="section release-install-section">
            <div className="container">
              <div className="section-title-wrap">
                <h2>Getting started</h2>
              </div>
              <div className="install-grid">
                <article className="install-card">
                  <h3>Get started</h3>
                  <ol>
                    {installSteps.map((step) => (
                      <li key={step}>{step}</li>
                    ))}
                  </ol>
                </article>
              </div>
            </div>
          </section>

          <section className="section release-callout-section">
            <div className="container release-callout">
              <div>
                <p className="eyebrow">Thank you</p>
                <h2>Thanks to everyone who tested Euterpe before launch.</h2>
              </div>
              <a className="btn btn-primary" href={freeDownloadHref}>
                Download free for Windows
              </a>
            </div>
          </section>
        </main>

        <SiteFooter
          checkoutRoute={checkoutRoute}
          releaseNotesRoute={releaseNotesRoute}
          privacyRoute={privacyRoute}
          termsRoute={termsRoute}
        />
      </div>
    );
  }

  if (route === 'privacy') {
    return (
      <LegalPage
        routeTitle="Privacy Policy"
        eyebrow="Privacy policy"
        title="How Euterpe handles your data"
        intro="This page explains the small amount of information needed to verify payment and answer support requests, what this website counts, and when the app goes online."
        summaryCards={privacySummaryCards}
        sections={privacySections}
        checkoutRoute={checkoutRoute}
        releaseNotesRoute={releaseNotesRoute}
        privacyRoute={privacyRoute}
        termsRoute={termsRoute}
      />
    );
  }

  if (route === 'terms') {
    return (
      <LegalPage
        routeTitle="Terms"
        eyebrow="Terms of sale"
        title="Purchase terms, refund review, and license notes"
        intro="These terms describe the one-time purchase, refunds, and the license for the Windows download and the Microsoft Store edition. The mobile app is not available yet; its section will apply when it is released."
        summaryCards={termsSummaryCards}
        sections={termsSections}
        checkoutRoute={checkoutRoute}
        releaseNotesRoute={releaseNotesRoute}
        privacyRoute={privacyRoute}
        termsRoute={termsRoute}
      />
    );
  }

  if (route === 'checkout') {
    return (
      <div className="landing-page checkout-page">
        <CheckoutHeader />
        <CheckoutPage
          checkoutRoute={checkoutRoute}
          releaseNotesRoute={releaseNotesRoute}
          privacyRoute={privacyRoute}
          termsRoute={termsRoute}
          supportEmail={supportEmail}
        />
        <SiteFooter
          checkoutRoute={checkoutRoute}
          releaseNotesRoute={releaseNotesRoute}
          privacyRoute={privacyRoute}
          termsRoute={termsRoute}
        />
      </div>
    );
  }

  if (route === 'lost-key') {
    return (
      <div className="landing-page checkout-page">
        <CheckoutHeader />
        <LostKeyPage />
        <SiteFooter
          checkoutRoute={checkoutRoute}
          releaseNotesRoute={releaseNotesRoute}
          privacyRoute={privacyRoute}
          termsRoute={termsRoute}
        />
      </div>
    );
  }

  return (
    <div className="landing-page">
      <LandingHeader
        menuOpen={menuOpen}
        setMenuOpen={setMenuOpen}
        checkoutRoute={checkoutRoute}
        releaseNotesRoute={releaseNotesRoute}
      />

      <main id="top">
        <section className="hero section">
          <div className="aurora-background" aria-hidden="true">
            <Aurora
              colorStops={['#2a2418', '#d4a24c', '#2a2418']}
              amplitude={0.45}
              blend={0.55}
              speed={0.7}
            />
          </div>

          <div className="container hero-grid">
            <div className="hero-copy" id="download">
              <p className="eyebrow">Windows desktop music player</p>
              <h1>Your music. On your terms.</h1>
              <p>
                A local-first Windows music player with fast queueing, responsive playback, and dependable downloads.
                Free to download: no payment, no account.
              </p>

              <div className="hero-actions">
                <a className="btn btn-primary" href={freeDownloadHref}>
                  Download free for Windows
                </a>
                <a className="btn btn-secondary" href={pricingRoute}>
                  Compare Free and Pro
                </a>
              </div>

              <p className="hero-meta">Free • Windows 10+ • 64-bit • Version {appVersion} • Euterpe Pro {price} once, no subscription</p>

              <ul className="benefits-row" aria-label="Key benefits">
                {heroBenefits.map((benefit) => (
                  <li key={benefit.label} className="benefit-chip">
                    <Icon name={benefit.icon} />
                    <span>{benefit.label}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div
              ref={heroCarouselRef}
              className={`hero-screenshot hero-carousel${isHeroDragging ? ' is-dragging' : ''}`}
              aria-label="Euterpe screenshots. Use the arrow keys to browse and Enter to view full size."
              role="region"
              tabIndex={0}
              onKeyDown={handleHeroKeyDown}
            >
              <div
                ref={heroViewportRef}
                className="hero-carousel-viewport"
                onPointerDown={handleHeroPointerDown}
                onPointerMove={handleHeroPointerMove}
                onPointerUp={handleHeroPointerUp}
                onPointerCancel={handleHeroPointerCancel}
              >
                <div
                  className={`hero-carousel-track${isHeroDragging || isHeroLoopResetting ? ' no-transition' : ''}`}
                  style={{
                    '--hero-slide-width': `${heroSlideWidthPct}%`,
                    '--hero-slide-gap': `${heroSlideGapPct}%`,
                    transform: heroTrackTransform
                  }}
                  onTransitionEnd={handleHeroTrackTransitionEnd}
                >
                  {loopedHeroImages.map((image, index) => {
                    const slideDistance = index - heroCenterFloatIndex;
                    const clampedDistance = Math.max(-1.2, Math.min(1.2, slideDistance));
                    const absoluteDistance = Math.min(Math.abs(slideDistance), 1.2);
                    const isCentred = absoluteDistance < 0.001;
                    const rotateY = clampedDistance * heroSideAngle;
                    const scale = 1 - absoluteDistance * 0.12;
                    const opacity = 1 - absoluteDistance * 0.38;
                    const blurPx = absoluteDistance * 1.2;
                    const brightness = 1 - absoluteDistance * 0.16;
                    // Side slides sit behind the centre one; the centre slide stays at depth 0 so the
                    // perspective doesn't magnify (and soften) the screenshot people are looking at.
                    const depthZ = -absoluteDistance * 48;
                    const isActiveSlide = index === activeHeroSlide;
                    const zIndex = 100 - Math.round(absoluteDistance * 20);

                    return (
                      <div
                        className={`hero-carousel-slide${isActiveSlide ? ' is-active' : ''}`}
                        key={`${image.name}-${index}`}
                        data-slide-index={index}
                        aria-hidden={!isActiveSlide}
                        style={{
                          transform: isCentred
                            ? 'none'
                            : `translateZ(${depthZ}px) rotateY(${rotateY}deg) scale(${scale})`,
                          opacity,
                          filter: isCentred ? 'none' : `blur(${blurPx}px) brightness(${brightness})`,
                          zIndex
                        }}
                      >
                        <img
                          className="hero-screenshot-image"
                          src={screenshotSrc(image.name)}
                          srcSet={screenshotSrcSet(image.name)}
                          sizes="(max-width: 760px) 84vw, 520px"
                          width={screenshotWidth}
                          height={screenshotHeight}
                          alt={isActiveSlide ? image.alt : ''}
                          draggable={false}
                          decoding="async"
                        />
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="hero-carousel-controls">
                <div className="hero-carousel-dots" aria-label="Choose a screenshot">
                  {heroImages.map((image, index) => (
                    <button
                      key={`${image.name}-dot`}
                      type="button"
                      className={`hero-carousel-dot${index === normalizedActiveHeroSlide ? ' active' : ''}`}
                      onClick={() => goToHeroSlide(index)}
                      aria-label={`Show screenshot ${index + 1}: ${image.alt}`}
                      aria-pressed={index === normalizedActiveHeroSlide}
                    />
                  ))}
                </div>
                <button
                  type="button"
                  className="hero-carousel-enlarge"
                  onClick={() => setLightboxIndex(normalizedActiveHeroSlide)}
                >
                  <Icon name="expand" />
                  <span>View full size</span>
                </button>
              </div>
            </div>

            {lightboxIndex !== null ? (
              <ScreenshotLightbox
                images={heroImages}
                index={lightboxIndex}
                onClose={closeLightbox}
                onStep={stepLightbox}
              />
            ) : null}
          </div>
        </section>

        <section className="section" id="features">
          <div className="container">
            <div className="section-title-wrap">
              <p className="eyebrow">Features</p>
              <h2>Everything your library needs, nothing it doesn’t</h2>
            </div>
            <div className="feature-rows">
              {featureRows.map((row) => {
                const image = heroImages[row.image];
                return (
                  <article key={row.title} className="feature-row">
                    <button
                      type="button"
                      className="feature-row-shot"
                      onClick={() => {
                        goToHeroSlide(row.image);
                        setLightboxIndex(row.image);
                      }}
                      aria-label={`View full size: ${image.alt}`}
                    >
                      <img
                        src={screenshotSrc(image.name)}
                        srcSet={screenshotSrcSet(image.name)}
                        sizes="(max-width: 900px) 92vw, 640px"
                        width={screenshotWidth}
                        height={screenshotHeight}
                        alt={image.alt}
                        loading="lazy"
                        decoding="async"
                      />
                    </button>
                    <div className="feature-row-copy">
                      <p className="eyebrow">{row.eyebrow}</p>
                      <h3>{row.title}</h3>
                      <p>{row.description}</p>
                      <ul>
                        {row.points.map((point) => (
                          <li key={point}>{point}</li>
                        ))}
                      </ul>
                    </div>
                  </article>
                );
              })}

              <article className="feature-row feature-row-keys">
                <div className="shortcut-grid" aria-label="Keyboard shortcuts">
                  {keyboardShortcuts.map((shortcut) => (
                    <div key={shortcut.label} className="shortcut">
                      <span>{shortcut.label}</span>
                      <span className="shortcut-keys">
                        {shortcut.keys.map((key) => (
                          <kbd key={key}>{key}</kbd>
                        ))}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="feature-row-copy">
                  <p className="eyebrow">Keyboard</p>
                  <h3>Never reach for the mouse</h3>
                  <p>
                    Every everyday action has a shortcut, so you can skip, search, and tidy playlists without leaving
                    the keyboard.
                  </p>
                </div>
              </article>
            </div>
          </div>
        </section>

        <section className="section" id="pricing">
          <div className="container">
            <div className="section-title-wrap">
              <p className="eyebrow">Free and Pro</p>
              <h2>Download free. Upgrade if you want more.</h2>
            </div>
            <div className="release-section-grid plans-grid">
              <article className="release-section-card plan-card">
                <p className="eyebrow">Euterpe</p>
                <h3 className="plan-price">Free</h3>
                <p className="plan-note">No payment, no account, no time limit.</p>
                <ul>
                  {freeFeatures.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
                <a className="btn btn-primary" href={freeDownloadHref}>
                  Download free for Windows
                </a>
                <p className="plan-footnote">
                  Lyrics and the downloader come with this download. The separate Microsoft Store edition has neither.
                </p>
              </article>
              <article className="release-section-card plan-card plan-card-pro">
                <p className="eyebrow">Euterpe Pro</p>
                <h3 className="plan-price">{price} <span>once</span></h3>
                <p className="plan-note">Everything in Free, plus:</p>
                <ul>
                  {proFeatures.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
                <a className="btn btn-secondary" href={checkoutRoute}>
                  Get Euterpe Pro
                </a>
                <p className="plan-footnote">
                  Pro unlocks in the free app with a licence key. No reinstall, no subscription.
                </p>
              </article>
            </div>
          </div>
        </section>

        <section className="section why-section" id="why-euterpe">
          <div className="container">
            <div className="section-title-wrap">
              <h2>Why Euterpe</h2>
            </div>
            <div className="why-grid">
              {whyCards.map((card) => (
                <article key={card.title} className="why-card">
                  <div className="feature-icon-wrap">
                    <Icon name={card.icon} />
                  </div>
                  <h3>{card.title}</h3>
                  <p>{card.description}</p>
                </article>
              ))}
            </div>
            <div className="release-facts" aria-label="At a glance">
              <span>Windows 10 or newer</span>
              <span>64-bit</span>
              <span>Version {appVersion}</span>
              <span>Free download</span>
              <span>Euterpe Pro {price} once</span>
            </div>
          </div>
        </section>

        <section className="section" id="about">
          <div className="container">
            <div className="section-title-wrap">
              <h2>About Euterpe</h2>
            </div>
            <p className="about-text">
              Euterpe is a music player for people who keep their own music. Point it at a folder and it becomes a
              playlist; everything plays from your own drive, with no account and nothing to stream. It is named after
              the Greek muse of music. Euterpe is free to download, Euterpe Pro is a one-time purchase. An Android
              version is in the works, but it isn't out yet.
            </p>
          </div>
        </section>

        <section className="final-cta section">
          <div className="container final-cta-inner">
            <div>
              <p className="eyebrow">Ready to listen</p>
              <h2>Your whole music library, in one fast, private player.</h2>
            </div>
            <div className="final-cta-actions">
              <a className="btn btn-primary" href={freeDownloadHref}>
                Download free for Windows
              </a>
              <a className="btn btn-secondary" href={checkoutRoute}>
                Get Euterpe Pro, {price}
              </a>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter
        checkoutRoute={checkoutRoute}
        releaseNotesRoute={releaseNotesRoute}
        privacyRoute={privacyRoute}
        termsRoute={termsRoute}
      />
    </div>
  );
}

function LandingHeader({ menuOpen, setMenuOpen, checkoutRoute, releaseNotesRoute }) {
  return (
    <header className="topbar">
      <div className="container topbar-inner">
        <a className="brand" href="#top" aria-label="Euterpe home">
          <img src="/EuterpeLogoBackgroundless.png" alt="Euterpe logo" />
          <span>Euterpe</span>
        </a>

        <button
          className="menu-toggle"
          type="button"
          onClick={() => setMenuOpen((value) => !value)}
          aria-expanded={menuOpen}
          aria-controls="site-nav"
          aria-label="Toggle navigation"
        >
          <span />
          <span />
          <span />
        </button>

        <nav id="site-nav" className={`site-nav ${menuOpen ? 'open' : ''}`}>
          <a href="#features" onClick={() => setMenuOpen(false)}>Features</a>
          <a href={pricingRoute} onClick={() => setMenuOpen(false)}>Free vs Pro</a>
          <a href="#why-euterpe" onClick={() => setMenuOpen(false)}>Why Euterpe</a>
          <a href="#about" onClick={() => setMenuOpen(false)}>About</a>
          <a href={releaseNotesRoute} onClick={() => setMenuOpen(false)}>Releases</a>
        </nav>

        <a className="btn btn-top" href={freeDownloadHref}>
          Download free
        </a>
      </div>
    </header>
  );
}

function ReleaseHeader({ checkoutRoute }) {
  return (
    <header className="topbar">
      <div className="container topbar-inner topbar-release">
        <a className="brand" href="#top" aria-label="Euterpe home">
          <img src="/EuterpeLogoBackgroundless.png" alt="Euterpe logo" />
          <span>Euterpe</span>
        </a>

        <div className="release-topbar-actions">
          <a className="btn btn-secondary" href="#top">
            Back to Home
          </a>
          <a className="btn btn-primary" href={freeDownloadHref}>
            Download free
          </a>
        </div>
      </div>
    </header>
  );
}

function CheckoutHeader() {
  return (
    <header className="topbar">
      <div className="container topbar-inner topbar-checkout">
        <a className="brand" href="#top" aria-label="Euterpe home">
          <img src="/EuterpeLogoBackgroundless.png" alt="Euterpe logo" />
          <span>Euterpe</span>
        </a>

        <a className="btn btn-secondary" href="#top">
          Back to home
        </a>
      </div>
    </header>
  );
}

function CheckoutPage({ checkoutRoute, releaseNotesRoute, privacyRoute, termsRoute, supportEmail }) {
  const [email, setEmail] = useState('');
  const [isStartingCheckout, setIsStartingCheckout] = useState(false);
  const [checkoutError, setCheckoutError] = useState('');
  const [isEmbeddedMounted, setIsEmbeddedMounted] = useState(false);
  const [isVerifyingPayment, setIsVerifyingPayment] = useState(false);
  const [isPaymentVerified, setIsPaymentVerified] = useState(false);
  const [verificationMessage, setVerificationMessage] = useState('');
  const [licenseKey, setLicenseKey] = useState('');
  const [licenseCopied, setLicenseCopied] = useState(false);
  // The text of the key file. Empty when the server is older and does not send one.
  const [keyFile, setKeyFile] = useState('');
  const [downloadsStarted, setDownloadsStarted] = useState(false);
  const [verificationAttempt, setVerificationAttempt] = useState(0);
  const checkoutMountRef = useRef(null);
  const embeddedCheckoutRef = useRef(null);

  const [hashValue, setHashValue] = useState(() => (typeof window === 'undefined' ? '' : window.location.hash));
  const [hashPath, hashQuery = ''] = hashValue.split('?');
  const isSuccessView = hashPath === checkoutSuccessRoute;

  useEffect(() => {
    if (typeof window === 'undefined') {
      return undefined;
    }

    const syncHashValue = () => {
      setHashValue(window.location.hash);
    };

    window.addEventListener('hashchange', syncHashValue);
    window.addEventListener('popstate', syncHashValue);

    // Fallback for integrations that mutate URL without consistently emitting events.
    const fallbackInterval = setInterval(syncHashValue, 250);

    return () => {
      window.removeEventListener('hashchange', syncHashValue);
      window.removeEventListener('popstate', syncHashValue);
      clearInterval(fallbackInterval);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (embeddedCheckoutRef.current) {
        embeddedCheckoutRef.current.destroy();
        embeddedCheckoutRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!isSuccessView) {
      setIsVerifyingPayment(false);
      setIsPaymentVerified(false);
      setVerificationMessage('');
      return;
    }

    const params = new URLSearchParams(hashQuery);
    const sessionId = params.get('session_id');

    if (!sessionId) {
      setIsPaymentVerified(false);
      setVerificationMessage('Missing checkout session. Return to checkout and try again.');
      return;
    }

    let cancelled = false;
    const verify = async () => {
      try {
        setIsVerifyingPayment(true);
        setVerificationMessage('');
        const response = await fetch(`/api/verify-session?session_id=${encodeURIComponent(sessionId)}`);
        const result = await response.json();

        if (cancelled) {
          return;
        }

        if (!response.ok || !result.verified) {
          setIsPaymentVerified(false);
          setVerificationMessage(result.message || 'Payment is not verified yet. If you just paid, retry verification in a moment.');
          return;
        }

        setIsPaymentVerified(true);
        setLicenseKey(typeof result.licenseKey === 'string' ? result.licenseKey : '');
        setKeyFile(typeof result.keyFile === 'string' ? result.keyFile : '');
      } catch (error) {
        if (!cancelled) {
          setIsPaymentVerified(false);
          setVerificationMessage('Could not verify payment right now. Retry verification in a moment.');
        }
      } finally {
        if (!cancelled) {
          setIsVerifyingPayment(false);
        }
      }
    };

    verify();
    return () => {
      cancelled = true;
    };
  }, [hashQuery, isSuccessView, verificationAttempt]);

  const handleCopyLicense = async () => {
    let copied = false;
    try {
      await navigator.clipboard.writeText(licenseKey);
      copied = true;
    } catch {
      // No clipboard permission (or an older browser): copy the selected text the old way.
      const box = document.getElementById('license-key');
      if (box) {
        box.focus();
        box.select();
        try {
          copied = document.execCommand('copy');
        } catch {
          copied = false;
        }
      }
    }
    setLicenseCopied(copied ? 'copied' : 'select');
    setTimeout(() => setLicenseCopied(false), 4000);
  };

  const saveKeyFile = () => {
    const url = URL.createObjectURL(new Blob([keyFile], { type: 'text/plain' }));
    clickDownloadLink(url, keyFileName);
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  };

  const handleDownloadPro = () => {
    saveKeyFile();
    // A moment later, because some browsers drop the first of two downloads started together.
    setTimeout(() => clickDownloadLink(freeDownloadHref), 500);
    setDownloadsStarted(true);
  };

  const handleRetryVerification = () => {
    if (isVerifyingPayment) {
      return;
    }
    setVerificationAttempt((previous) => previous + 1);
  };

  const handleStartCheckout = async () => {
    setCheckoutError('');

    if (!email.trim()) {
      setCheckoutError('Enter an email address to continue.');
      return;
    }

    if (!stripePublishableKey) {
      setCheckoutError('Stripe is not configured. Add VITE_STRIPE_PUBLISHABLE_KEY and redeploy.');
      return;
    }

    try {
      setIsStartingCheckout(true);
      if (embeddedCheckoutRef.current) {
        embeddedCheckoutRef.current.destroy();
        embeddedCheckoutRef.current = null;
      }

      const stripeLoading = getStripe();
      stripeLoading.catch(() => {}); // reported below, unless creating the session fails first

      const response = await fetch('/api/create-checkout-session', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ email })
      });

      const result = await response.json();
      if (!response.ok || !result.clientSecret) {
        throw new Error(result.error || 'Could not start checkout session.');
      }

      const stripe = await stripeLoading;
      if (!stripe) {
        throw new Error('Stripe failed to initialize.');
      }

      const embeddedCheckout = await stripe.createEmbeddedCheckoutPage({
        clientSecret: result.clientSecret
      });

      embeddedCheckoutRef.current = embeddedCheckout;
      if (checkoutMountRef.current) {
        embeddedCheckout.mount(checkoutMountRef.current);
      }

      setIsEmbeddedMounted(true);
    } catch (error) {
      setCheckoutError(error instanceof Error ? error.message : 'Could not start checkout.');
      setIsEmbeddedMounted(false);
    } finally {
      setIsStartingCheckout(false);
    }
  };

  return (
    <main className="checkout-main" id="top">
      <section className="section checkout-section">
        <div className="container checkout-shell">
          <a className="checkout-back" href="#">Back to product</a>

          <div className="checkout-intro">
            <h1>{!isSuccessView
              ? 'Get Euterpe Pro'
              : isPaymentVerified
                ? 'Payment complete'
                : verificationMessage
                  ? 'We could not confirm this payment'
                  : 'Checking your payment'}</h1>
            <p>
              {isSuccessView
                ? isPaymentVerified
                  ? keyFile
                    ? 'Download Euterpe Pro for Windows. Your key comes with it.'
                    : 'Copy your Euterpe Pro licence key, or download Euterpe for Windows.'
                  : `If you were charged and don't see your key, email ${supportEmail} and we'll sort it out.`
                : 'Secure Stripe checkout for Euterpe Pro on Windows.'}
            </p>
            {isSuccessView ? null : (
              <p className="checkout-free-note">
                Not ready to pay? <a href={freeDownloadHref}>Download Euterpe free</a> and upgrade from inside the app
                whenever you like.
              </p>
            )}
          </div>

          <div className={`checkout-grid${isSuccessView ? ' is-success' : ''}`}>
            <article className="checkout-card order-card" aria-label="Order summary">
              <h2>Your order</h2>

              <div className="order-product-row">
                <img src="/EuterpeIcon.png" alt="Euterpe app icon" />
                <div>
                  <strong>Euterpe Pro</strong>
                  <p>One-time purchase</p>
                </div>
                <span className="order-badge">ONE-TIME</span>
              </div>

              <ul className="order-list">
                <li>Euterpe Pro licence key</li>
                <li>More formats (M4A, ALAC, Opus, WMA), equalizer, crossfade, tag editing, smart playlists and cover art</li>
                <li>Unlocks Pro in the free Windows app, no reinstall</li>
                <li>Plays your own music, offline</li>
                <li>Lifetime updates on this version line</li>
                <li>Single Windows device license</li>
              </ul>

              <div className="order-total-row">
                <span>Total (USD)</span>
                <strong>{price}</strong>
              </div>

              <p className="checkout-meta">No subscription. Pay once and own forever.</p>
            </article>

            <article className="checkout-card payment-card" aria-label="Payment details">
              <div className="payment-card-head">
                <h2>{isSuccessView ? 'Licence and download' : 'Checkout'}</h2>
                <span>{!isSuccessView ? 'Stripe embedded checkout' : isPaymentVerified ? 'Verified by server' : 'Not confirmed yet'}</span>
              </div>

              {isSuccessView ? (
                <div className="checkout-form">
                  <div role="status">
                    {isVerifyingPayment ? (
                      <p className="checkout-disclaimer">Verifying payment status...</p>
                    ) : null}
                    {verificationMessage ? (
                      <p className="checkout-placeholder-note">{verificationMessage}</p>
                    ) : null}
                    {isPaymentVerified ? (
                      <p className="checkout-disclaimer">Payment verified. Thank you!</p>
                    ) : null}
                  </div>

                  {isPaymentVerified ? (
                    <>
                      {keyFile ? (
                        <div className="pro-download">
                          <button type="button" className="btn btn-primary checkout-submit" onClick={handleDownloadPro}>
                            Download Euterpe Pro
                          </button>
                          <p className="checkout-disclaimer" role="status">
                            {downloadsStarted
                              ? 'Two downloads started: your key file and Euterpe.exe. If your browser asks, allow both. If one is missing, use its link below.'
                              : 'This saves two files. If your browser asks, allow both.'}
                          </p>
                          <p className="pro-download-links">
                            <span>Or one at a time:</span>
                            <button type="button" className="text-link" onClick={saveKeyFile}>Key file</button>
                            <a className="text-link" href={freeDownloadHref}>Euterpe.exe</a>
                          </p>
                          <ol className="pro-steps">
                            <li>Keep both files in the same folder: <strong>{keyFileName}</strong> and <strong>Euterpe.exe</strong>.</li>
                            <li>Open Euterpe.</li>
                            <li>Pro is on.</li>
                          </ol>
                          <p className="checkout-disclaimer">
                            Already have Euterpe 1.1.3 or newer? Put the key file in the same folder as your Euterpe.exe and open it again. Or click <strong>Upgrade to Pro</strong> in the app and paste the key below.
                          </p>
                        </div>
                      ) : null}
                      {licenseKey ? (
                        <div className="license-block">
                          <label htmlFor="license-key">Your Euterpe Pro licence key</label>
                          <textarea id="license-key" className="license-key" readOnly rows={4} value={licenseKey} spellCheck={false} onFocus={(event) => event.target.select()} />
                          <button type="button" className={`btn ${keyFile ? 'btn-secondary' : 'btn-primary'} checkout-submit`} onClick={handleCopyLicense}>
                            {licenseCopied === 'copied' ? 'Copied' : licenseCopied === 'select' ? 'Selected: press Ctrl+C' : 'Copy licence key'}
                          </button>
                          {keyEmailsEnabled ? (
                            <p className="checkout-disclaimer">We also email your key to the address you used at checkout.</p>
                          ) : null}
                          <p className="checkout-disclaimer" aria-live="polite">
                            {keyFile ? null : (
                              <>
                                Already have Euterpe? Open it, click <strong>Upgrade to Pro</strong> at the top right, paste the key and choose Activate. No new download needed.{' '}
                              </>
                            )}
                            Keep the key somewhere safe: you will need it if you reinstall Euterpe. You can also bookmark this page to see the key again; anyone with its address can see it too, so keep it private.
                          </p>
                        </div>
                      ) : (
                        <p className="checkout-placeholder-note">
                          Your licence key couldn't be shown here. Email {supportEmail} with your checkout email address and we'll send it.
                        </p>
                      )}
                      <div className="checkout-flow-links" aria-label="Release and support links">
                        <a href={releaseNotesRoute}>View release notes</a>
                        <a href={privacyRoute}>Privacy policy</a>
                        <a href={termsRoute}>Terms and refund policy</a>
                        <a href={`mailto:${supportEmail}`}>Contact support</a>
                      </div>
                      {keyFile ? null : (
                        <a
                          className={`btn ${licenseKey ? 'btn-secondary' : 'btn-primary'} checkout-submit`}
                          href={freeDownloadHref}
                        >
                          {licenseKey ? 'Or download Euterpe.exe' : 'Download Euterpe.exe'}
                        </a>
                      )}
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        className="btn btn-primary checkout-submit"
                        onClick={handleRetryVerification}
                        disabled={isVerifyingPayment}
                      >
                        {isVerifyingPayment ? 'Verifying payment...' : 'Retry verification'}
                      </button>
                      <a className="btn btn-secondary checkout-submit" href={checkoutRoute}>
                        Return to checkout
                      </a>
                    </>
                  )}
                </div>
              ) : (
                <form className="checkout-form" onSubmit={(event) => event.preventDefault()}>
                  <label>
                    Email
                    <input
                      type="email"
                      placeholder="you@example.com"
                      autoComplete="email"
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                    />
                  </label>


                  <button
                    type="button"
                    className="btn btn-primary checkout-submit"
                    onClick={handleStartCheckout}
                    disabled={isStartingCheckout}
                  >
                    {isStartingCheckout ? 'Starting secure checkout...' : 'Continue to secure checkout'}
                  </button>

                  {checkoutError ? (
                    <p className="checkout-placeholder-note" role="alert">
                      {checkoutError}
                    </p>
                  ) : null}

                  <p className="checkout-disclaimer">
                    Secure checkout is handled by Stripe. Card and wallet options appear in the embedded form.
                  </p>

                  {keyEmailsEnabled ? (
                    <p className="checkout-disclaimer">
                      Already bought Euterpe Pro? <a className="text-link" href={lostKeyRoute}>Lost your key?</a>
                    </p>
                  ) : null}

                  <div className="checkout-flow-links" aria-label="Release and support links">
                    <a href={releaseNotesRoute}>View release notes</a>
                    <a href={privacyRoute}>Privacy policy</a>
                    <a href={termsRoute}>Terms and refund policy</a>
                    <a href={`mailto:${supportEmail}`}>Contact support</a>
                  </div>

                  <div
                    className={`embedded-checkout-shell${isEmbeddedMounted ? ' is-ready' : ''}`}
                    ref={checkoutMountRef}
                    aria-live="polite"
                  />
                </form>
              )}
            </article>
          </div>

          <div className="checkout-trust-row" aria-label="Checkout trust indicators">
            <article className="trust-item">
              <h3>Secure checkout</h3>
              <p>Payments are handled by Stripe with server-side session verification and short-lived access tokens.</p>
            </article>
            <article className="trust-item">
              <h3>Instant access</h3>
              <p>Your licence key and download appear as soon as payment is verified.</p>
            </article>
            <article className="trust-item">
              <h3>Windows ready</h3>
              <p>Built for Windows 10 and newer, optimized for desktop playback.</p>
            </article>
          </div>

          <div className="checkout-alt-links">
            <a href="#top">Return to home</a>
            <a href={releaseNotesRoute}>View release notes</a>
          </div>
        </div>
      </section>
    </main>
  );
}

// Starts a download the way a click on a link does, without leaving the page.
function clickDownloadLink(href, fileName) {
  const link = document.createElement('a');
  link.href = href;
  if (fileName) {
    link.download = fileName;
  }
  document.body.appendChild(link);
  link.click();
  link.remove();
}

const lostKeyMessages = {
  sent: "If a purchase was made with that address, we've sent the key to it. Check spam too.",
  invalid: 'Enter a full email address, like you@example.com.',
  busy: 'Too many requests just now. Wait a few minutes and try again.',
  offline: "We couldn't reach the site. Check your internet connection and try again.",
  failed: `Something went wrong on our side. Try again in a few minutes, or email ${supportEmail}.`
};

function LostKeyPage() {
  const [email, setEmail] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [result, setResult] = useState('');
  const headingRef = useRef(null);
  const inputRef = useRef(null);
  const isError = Boolean(result) && result !== 'sent';

  // The link that led here is gone, so start keyboard and screen-reader users at the top of this page.
  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
  }, []);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (isSending) {
      return;
    }

    const address = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) {
      setResult('invalid');
      inputRef.current?.focus();
      return;
    }

    setResult('');
    setIsSending(true);
    let outcome;
    try {
      const response = await fetch('/api/resend-key', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: address }),
        signal: AbortSignal.timeout(30000)
      });
      if (response.ok) {
        outcome = 'sent';
      } else if (response.status === 400) {
        outcome = 'invalid';
      } else {
        outcome = response.status === 429 ? 'busy' : 'failed';
      }
    } catch {
      outcome = 'offline';
    }
    setIsSending(false);
    setResult(outcome);
    if (outcome === 'invalid') {
      inputRef.current?.focus();
    }
  };

  return (
    <main className="checkout-main" id="top">
      <section className="section checkout-section">
        <div className="container checkout-shell lost-key-shell">
          <a className="checkout-back" href={checkoutRoute}>Back to checkout</a>

          <div className="checkout-intro">
            <h1 ref={headingRef} tabIndex={-1}>Lost your key?</h1>
            <p>Enter the email address you used when you bought Euterpe Pro on this site, and we'll send your key again.</p>
          </div>

          <div className="checkout-card">
            <form className="checkout-form lost-key-form" onSubmit={handleSubmit} noValidate>
              <label>
                Email used at checkout
                <input
                  ref={inputRef}
                  type="email"
                  placeholder="you@example.com"
                  autoComplete="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  aria-invalid={result === 'invalid'}
                  aria-describedby="lost-key-result"
                />
              </label>
              <button type="submit" className="btn btn-primary checkout-submit" aria-disabled={isSending}>
                {isSending ? 'Sending...' : 'Send my key'}
              </button>
              <p
                id="lost-key-result"
                className={isError ? 'checkout-placeholder-note' : 'lost-key-sent'}
                role="status"
              >
                {result ? lostKeyMessages[result] : ''}
              </p>
              <p className="checkout-disclaimer">
                No longer have that address? Email <a className="text-link" href={`mailto:${supportEmail}`}>{supportEmail}</a>.
              </p>
            </form>
          </div>
        </div>
      </section>
    </main>
  );
}

function LegalPage({
  eyebrow,
  title,
  intro,
  summaryCards,
  sections,
  checkoutRoute,
  releaseNotesRoute,
  privacyRoute,
  termsRoute
}) {
  return (
    <div className="landing-page legal-page">
      <ReleaseHeader checkoutRoute={checkoutRoute} />
      <main className="release-notes-shell">
        <section className="section release-hero">
          <div className="container release-hero-grid">
            <div className="release-hero-copy">
              <p className="eyebrow">{eyebrow}</p>
              <h1>{title}</h1>
              <p>{intro}</p>
              <div className="hero-actions release-actions">
                <a className="btn btn-primary" href={freeDownloadHref}>
                  Download free for Windows
                </a>
                <a className="btn btn-secondary" href={releaseNotesRoute}>
                  View Release Notes
                </a>
              </div>
            </div>

            <div className="release-hero-panel" aria-label={`${title} summary`}>
              {summaryCards.map((card) => (
                <div key={card.title} className="release-summary-card">
                  <span>{card.eyebrow}</span>
                  <strong>{card.title}</strong>
                  <p>{card.description}</p>
                </div>
              ))}
              <div className="release-summary-card muted">
                <span>Quick links</span>
                <strong>Purchase and support</strong>
                <p>
                  <a href={privacyRoute}>Privacy policy</a> · <a href={termsRoute}>Terms and refund policy</a>
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className="section release-sections-section">
          <div className="container release-section-grid">
            {sections.map((section) => (
              <article key={section.title} className="release-section-card">
                <h2>{section.title}</h2>
                <ul>
                  {section.items.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        </section>
      </main>

      <SiteFooter
        checkoutRoute={checkoutRoute}
        releaseNotesRoute={releaseNotesRoute}
        privacyRoute={privacyRoute}
        termsRoute={termsRoute}
      />
    </div>
  );
}

function SiteFooter({ checkoutRoute, releaseNotesRoute, privacyRoute, termsRoute }) {
  return (
    <footer className="site-footer">
      <div className="container footer-grid">
        <div className="footer-brand">
          <a className="brand" href="#top" aria-label="Euterpe home">
            <img src="/EuterpeLogoBackgroundless.png" alt="Euterpe logo" />
            <span>Euterpe</span>
          </a>
          <p>Focused listening. Local libraries. Zero clutter. Published by {publisherName}.</p>
        </div>

        <div className="footer-column">
          <h3>Product</h3>
          <a href="#features">Features</a>
          <a href={pricingRoute}>Free vs Pro</a>
          <a href="#why-euterpe">Why Euterpe</a>
          <a href="#about">About</a>
          <a href={releaseNotesRoute}>Release Notes</a>
        </div>

        <div className="footer-column">
          <h3>Support</h3>
          <a href={`mailto:${supportEmail}`}>Contact Support</a>
          <a href={`mailto:${supportEmail}?subject=Euterpe%20Issue`}>Report an Issue</a>
          {keyEmailsEnabled ? <a href={lostKeyRoute}>Lost your key?</a> : null}
        </div>

        <div className="footer-column">
          <h3>Guides</h3>
          <a href="/free-flac-player-windows">Free FLAC player</a>
          <a href="/offline-music-player">Offline music player</a>
          <a href="/folder-based-music-player">Folder-based player</a>
          <a href="/windows-media-player-alternative">Media Player alternative</a>
        </div>

        <div className="footer-column">
          <h3>Legal</h3>
          <a href={termsRoute}>Terms and Refunds</a>
          <a href={privacyRoute}>Privacy Policy</a>
        </div>

        <div className="footer-column footer-download">
          <h3>Download</h3>
          <a className="btn btn-primary" href={freeDownloadHref}>
            Download free
          </a>
          <a href={checkoutRoute}>Get Euterpe Pro, {price}</a>
          <a href={releaseNotesRoute}>View Release Notes</a>
        </div>
      </div>

      <div className="footer-legal">
        <div className="container footer-legal-inner">
          <span>© 2026 {publisherName}</span>
          <span>{supportEmail}</span>
        </div>
      </div>
    </footer>
  );
}

function ScreenshotLightbox({ images, index, onClose, onStep }) {
  const closeButtonRef = useRef(null);
  const image = images[index];

  useEffect(() => {
    closeButtonRef.current?.focus({ preventScroll: true });
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        onStep(1);
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        onStep(-1);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose, onStep]);

  const handleBackdropClick = (event) => {
    if (event.target === event.currentTarget) {
      onClose();
    }
  };

  // Rendered at the end of <body> so no ancestor's stacking context or transform can sit on top of it.
  return createPortal(
    <div
      className="lightbox"
      role="dialog"
      aria-modal="true"
      aria-label={`Screenshot ${index + 1} of ${images.length}`}
      onClick={handleBackdropClick}
    >
      <button ref={closeButtonRef} type="button" className="lightbox-close" onClick={onClose} aria-label="Close">
        <Icon name="close" />
      </button>
      <button type="button" className="lightbox-step prev" onClick={() => onStep(-1)} aria-label="Previous screenshot">
        <Icon name="chevron-left" />
      </button>
      <figure className="lightbox-figure" onClick={handleBackdropClick}>
        <img
          key={image.name}
          className="lightbox-image"
          src={`/screenshots/${image.name}@2x.webp`}
          srcSet={screenshotSrcSet(image.name)}
          sizes="min(94vw, 141vh, 1600px)"
          width={screenshotWidth}
          height={screenshotHeight}
          alt={image.alt}
        />
        <figcaption>
          <span>{image.alt}</span>
          <span className="lightbox-count">{index + 1} / {images.length}</span>
        </figcaption>
      </figure>
      <button type="button" className="lightbox-step next" onClick={() => onStep(1)} aria-label="Next screenshot">
        <Icon name="chevron-right" />
      </button>
    </div>,
    document.body
  );
}

function Icon({ name }) {
  const common = {
    width: 18,
    height: 18,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.8,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    'aria-hidden': 'true'
  };

  switch (name) {
    case 'library':
      return (
        <svg {...common}>
          <path d="M3 6h18" />
          <path d="M5 6v13h14V6" />
          <path d="M9 10h6" />
          <path d="M9 14h4" />
        </svg>
      );
    case 'bolt':
      return (
        <svg {...common}>
          <path d="M13 2L4 14h7l-1 8 10-14h-7l1-6z" />
        </svg>
      );
    case 'shield':
      return (
        <svg {...common}>
          <path d="M12 3l7 3v6c0 5-3.5 8-7 9-3.5-1-7-4-7-9V6l7-3z" />
        </svg>
      );
    case 'windows':
      return (
        <svg {...common}>
          <path d="M3 4l8-1v8H3V4z" />
          <path d="M13 3l8-1v9h-8V3z" />
          <path d="M3 13h8v8l-8-1v-7z" />
          <path d="M13 13h8v9l-8-1v-8z" />
        </svg>
      );
    case 'queue':
      return (
        <svg {...common}>
          <path d="M4 7h10" />
          <path d="M4 12h10" />
          <path d="M4 17h10" />
          <path d="M17 10l3 2-3 2z" />
        </svg>
      );
    case 'download':
      return (
        <svg {...common}>
          <path d="M12 3v11" />
          <path d="M8 10l4 4 4-4" />
          <path d="M4 20h16" />
        </svg>
      );
    case 'search':
      return (
        <svg {...common}>
          <circle cx="11" cy="11" r="7" />
          <path d="M20 20l-3.5-3.5" />
        </svg>
      );
    case 'playlist':
      return (
        <svg {...common}>
          <path d="M4 6h10" />
          <path d="M4 12h10" />
          <path d="M4 18h6" />
          <path d="M16 8v8" />
          <path d="M13 13l3 3 3-3" />
        </svg>
      );
    case 'monitor':
      return (
        <svg {...common}>
          <rect x="3" y="5" width="18" height="12" rx="2" />
          <path d="M8 21h8" />
          <path d="M12 17v4" />
        </svg>
      );
    case 'expand':
      return (
        <svg {...common}>
          <path d="M15 3h6v6" />
          <path d="M9 21H3v-6" />
          <path d="M21 3l-7 7" />
          <path d="M3 21l7-7" />
        </svg>
      );
    case 'close':
      return (
        <svg {...common}>
          <path d="M6 6l12 12" />
          <path d="M18 6L6 18" />
        </svg>
      );
    case 'chevron-left':
      return (
        <svg {...common}>
          <path d="M15 5l-7 7 7 7" />
        </svg>
      );
    case 'chevron-right':
      return (
        <svg {...common}>
          <path d="M9 5l7 7-7 7" />
        </svg>
      );
    case 'tag':
      return (
        <svg {...common}>
          <path d="M20 12l-8 8-8-8V4h8l8 8z" />
          <circle cx="9" cy="9" r="1" />
        </svg>
      );
    default:
      return null;
  }
}

export default App;