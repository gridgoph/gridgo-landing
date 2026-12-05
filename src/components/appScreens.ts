/**
 * The real GRIDGO client app screens the landing page shows on its phone.
 *
 * Each is the app area (390 x 790 pt) of a capture from the gridgo-assets
 * hub, saved at 2x as WebP, once in the app's light theme and once in its
 * dark theme. The phone shows whichever matches the page. Design and upload
 * are the same screen in both; tracking is not yet (see `darkAlt`).
 *
 * Public page rules: these screens must never show a price, fee, peso amount
 * or total, nor a real person's details. Look at a new capture for both before
 * adding it; scripts/check-hero-phone.mjs holds the list of reviewed files.
 */
export type AppScreen = {
  light: string;
  dark: string;
  alt: string;
  /** Only where the dark capture shows something the light one does not. */
  darkAlt?: string;
};

export const APP_SCREENS = {
  design: {
    light: '/app-screens/client-design.webp',
    dark: '/app-screens/client-design-dark.webp',
    alt: 'The GRIDGO app asking “What are you printing?”, with print categories to pick from, such as marketing collateral and corporate merchandise.',
  },
  upload: {
    light: '/app-screens/client-upload.webp',
    dark: '/app-screens/client-upload-dark.webp',
    alt: 'The GRIDGO app’s artwork step: an Upload from phone button for the file you want printed.',
  },
  track: {
    light: '/app-screens/client-track.webp',
    dark: '/app-screens/client-track-dark.webp',
    alt: 'The GRIDGO app tracking a delivery on a live map: “On the way to you”, with buttons to message or call the rider.',
    // The live map has no dark capture yet, so the dark phone shows the same
    // moment on the order page: its status and progress.
    darkAlt: 'The GRIDGO app showing an order out for delivery, with its progress through order, printing, dispatch and delivered.',
  },
} satisfies Record<string, AppScreen>;

export const screenSrc = (screen: AppScreen, dark: boolean) => (dark ? screen.dark : screen.light);
export const screenAlt = (screen: AppScreen, dark: boolean) => (dark ? (screen.darkAlt ?? screen.alt) : screen.alt);
