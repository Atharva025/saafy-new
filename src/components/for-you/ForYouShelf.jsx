import ForYouModuleHeader from './ForYouModuleHeader'

export default function ForYouShelf({
  id,
  title,
  subtitle,
  children,
  fonts,
  colors,
  onShowAll,
  eyebrow,
}) {
  const showAllAction = onShowAll ? (
    <button type="button" className="fy-btn-ghost" onClick={onShowAll}>
      Show all
    </button>
  ) : null

  return (
    <section id={id}>
      <ForYouModuleHeader
        eyebrow={eyebrow}
        title={title}
        subtitle={subtitle}
        action={showAllAction}
        fonts={fonts}
        colors={colors}
      />
      {children}
    </section>
  )
}
