export default function ForYouHeroSkeleton({ isMobile, colors, fonts }) {
  const block = colors.paperDarker
  return (
    <section style={{ padding: isMobile ? '8px 0' : '12px 0' }} aria-hidden>
      <div style={{ width: 80, height: 12, borderRadius: 4, background: block, marginBottom: 12 }} />
      <div style={{ width: '60%', maxWidth: 320, height: 32, borderRadius: 6, background: block, marginBottom: 10 }} />
      <div style={{ width: '90%', maxWidth: 480, height: 14, borderRadius: 4, background: block, marginBottom: 20 }} />
      <div style={{ display: 'flex', gap: 8 }}>
        <div style={{ width: 110, height: 40, borderRadius: 8, background: block }} />
        <div style={{ width: 100, height: 40, borderRadius: 8, background: block }} />
      </div>
    </section>
  )
}
