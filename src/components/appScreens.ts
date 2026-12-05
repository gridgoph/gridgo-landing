/**
 * The real GRIDGO client app screens the landing page shows on its phone.
 *
 * Each is the app area (390 x 790 pt) of a light-mode capture from the
 * gridgo-assets hub, saved at 2x as WebP. The light theme is used in both page
 * themes: the live-map screen exists only as a light capture, and a phone that
 * switched theme partway through the tour would read as a glitch.
 *
 * Public page rules: these screens must never show a price, fee, peso amount
 * or total, nor a real person's details. Look at a new capture for both before
 * adding it; scripts/check-hero-phone.mjs holds the list of reviewed files.
 */
export type AppScreen = {
  src: string;
  alt: string;
};

export const APP_SCREENS = {
  design: {
    src: '/app-screens/client-design.webp',
    alt: 'The GRIDGO app asking “What are you printing?”, with print categories to pick from, such as marketing collateral and corporate merchandise.',
  },
  upload: {
    src: '/app-screens/client-upload.webp',
    alt: 'The GRIDGO app’s artwork step: an Upload from phone button for the file you want printed.',
  },
  track: {
    src: '/app-screens/client-track.webp',
    alt: 'The GRIDGO app tracking a delivery on a live map: “On the way to you”, with buttons to message or call the rider.',
  },
} satisfies Record<string, AppScreen>;

