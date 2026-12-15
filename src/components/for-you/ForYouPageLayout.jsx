import { forYouLayout } from './forYouTokens'

export default function ForYouPageLayout({ children }) {
  return (
    <div
      id="section-for-you"
      className="for-you-page-root"
      style={{
        maxWidth: forYouLayout.maxWidth,
        margin: '0 auto',
        paddingTop: forYouLayout.paddingTop,
        paddingLeft: forYouLayout.paddingX,
        paddingRight: forYouLayout.paddingX,
        display: 'flex',
        flexDirection: 'column',
        gap: 'var(--fy-section-gap, 40px)',
      }}
    >
      {children}
    </div>
  )
}
