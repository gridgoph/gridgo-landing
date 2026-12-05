/**
 * The real GRIDGO client app screens the landing page shows on its phone.
 *
 * Each is the app area (390 x 790 pt) of a capture from the gridgo-assets
 * hub, saved at 2x as WebP, once in the app's light theme and once in its
 * dark theme, the same screen in both. The phone shows whichever matches the
 * page: the first at the top of the page, the second where it lands beside
 * Beta Access. The phone itself, and how a capture becomes its display, is
 * src/components/phone3d.
 *
 * Public page rules: these screens must never show a price, fee, peso amount
 * or total, nor a real person's details. Look at a new capture for both before
 * adding it; scripts/check-hero-phone.mjs holds the list of reviewed files.
 */
export type AppScreen = {
  light: string;
  dark: string;
  /** Describes the screen, which is the same one in both themes. */
  alt: string;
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
} satisfies Record<string, AppScreen>;
