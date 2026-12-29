import { lazy } from 'react'

/**
 * Keep the landing page's motion and media out of the critical path for
 * /download, /invite, /support and /desk on mobile data.
 */
export const LandingRoute = lazy(() => import('./App'))

export const SupportRoute = lazy(() =>
  import('./SupportPage').then((m) => ({ default: m.SupportPage })),
)

export const DownloadRoute = lazy(() =>
  import('./DownloadPage').then((m) => ({ default: m.DownloadPage })),
)

export const ShopRoute = lazy(() => import('./shop/ShopPage'))

export const InviteRoute = lazy(() =>
  import('./InvitePage').then((m) => ({ default: m.InvitePage })),
)

export const TutorialsRoute = lazy(() =>
  import('./TutorialsPage').then((m) => ({ default: m.TutorialsPage })),
)

export const DeskRoute = lazy(() =>
  import('./desk/DeskPage').then((m) => ({ default: m.DeskPage })),
)

export const ReportRoute = lazy(() =>
  import('./ReportPage').then((m) => ({ default: m.ReportPage })),
)

export const PrivacyRoute = lazy(() =>
  import('./legal/PrivacyPage').then((m) => ({ default: m.PrivacyPage })),
)

export const TermsRoute = lazy(() =>
  import('./legal/TermsPage').then((m) => ({ default: m.TermsPage })),
)

export const DeleteAccountRoute = lazy(() =>
  import('./legal/DeleteAccountPage').then((m) => ({ default: m.DeleteAccountPage })),
)

export const LegalLibraryRoute = lazy(() =>
  import('./legal/LegalLibraryPages').then((m) => ({ default: m.LegalLibraryPage })),
)

export const LegalDocumentRoute = lazy(() =>
  import('./legal/LegalLibraryPages').then((m) => ({ default: m.LegalDocumentPage })),
)

export const EarlyAccessStatusRoute = lazy(() =>
  import('./earlyAccess/EarlyAccessStatusPage').then((m) => ({ default: m.EarlyAccessStatusPage })),
)
