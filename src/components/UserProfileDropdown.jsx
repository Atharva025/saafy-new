import { useTheme } from '@/context/ThemeContext'
import { LogOut, User, BarChart3, FolderHeart, Settings, Mic2 } from 'lucide-react'

export default function UserProfileDropdown({
  currentUser,
  showUserDropdown,
  setShowUserDropdown,
  setShowAuthModal,
  handleSignOut,
  dropdownRef,
  isMobile = false,
  iconBtnStyle
}) {
  const { isDark, colors, fonts } = useTheme()

  // Base iconBtnStyle fallback if not provided
  const getButtonStyle = () => {
    if (iconBtnStyle) {
      return iconBtnStyle(showUserDropdown)
    }

    return {
      width: '36px',
      height: '36px',
      borderRadius: '50%',
      background: showUserDropdown
        ? (isDark ? 'rgba(224, 115, 86, 0.15)' : 'rgba(196, 92, 62, 0.10)')
        : 'transparent',
      backgroundImage: 'none',
      border: showUserDropdown
        ? `1px solid ${colors.accent}`
        : `1px solid transparent`,
      boxShadow: showUserDropdown ? 'var(--shadow-ske-inset-sm)' : 'none',
      cursor: 'pointer',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      color: showUserDropdown ? colors.accent : colors.ink,
      transition: 'all 200ms cubic-bezier(0.16, 1, 0.3, 1)',
      position: 'relative',
    }
  }

  const buttonStyle = isMobile
    ? {
      width: '34px',
      height: '34px',
      borderRadius: '50%',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: 0,
      overflow: 'hidden',
      border: currentUser
        ? `1px solid ${colors.accent}40`
        : `1px solid transparent`,
      background: currentUser
        ? (currentUser.avatarColor || `linear-gradient(135deg, ${colors.accent} 0%, ${isDark ? '#F0956C' : '#A84030'} 100%)`)
        : 'transparent',
      cursor: 'pointer',
      boxShadow: 'none',
      transition: 'all 0.2s ease',
    }
    : {
      ...getButtonStyle(),
      width: '38px',
      height: '38px',
      borderRadius: '50%',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: 0,
      overflow: 'hidden',
    }

  return (
    <div ref={dropdownRef} style={{ position: 'relative', flexShrink: 0 }}>
      <button
        onClick={() => {
          if (currentUser) {
            setShowUserDropdown(!showUserDropdown)
          } else {
            setShowAuthModal(true)
          }
        }}
        style={buttonStyle}
        title={currentUser ? `Account: ${currentUser.username}` : "Sign In"}
        aria-label={currentUser ? `Account settings for ${currentUser.username}` : "Sign In"}
      >
        {currentUser ? (
          <div style={{
            width: '100%',
            height: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: currentUser.avatarColor || `linear-gradient(135deg, ${colors.accent} 0%, ${isDark ? '#F0956C' : '#A84030'} 100%)`,
            color: '#fff',
            fontWeight: 700,
            fontSize: isMobile ? '0.72rem' : '0.85rem',
            fontFamily: fonts.mono,
            textTransform: 'uppercase',
            letterSpacing: '0.02em',
          }}>
            {currentUser.username.substring(0, 2)}
          </div>
        ) : (
          <User size={isMobile ? 16 : 18} style={{ color: isMobile ? colors.inkMuted : undefined }} />
        )}
      </button>

      {currentUser && showUserDropdown && (
        <>
          <div style={{
            position: 'absolute',
            top: 'calc(100% + 10px)',
            right: isMobile ? 'auto' : 0,
            left: isMobile ? 0 : 'auto',
            width: isMobile ? '200px' : '248px',
            background: isDark
              ? 'rgba(20, 17, 15, 0.96)'
              : 'rgba(255, 253, 250, 0.98)',
            backdropFilter: 'blur(32px) saturate(200%)',
            WebkitBackdropFilter: 'blur(32px) saturate(200%)',
            borderRadius: isMobile ? '16px' : '16px',
            border: isDark ? '1px solid rgba(255,255,255,0.12)' : '1px solid rgba(255,255,255,0.9)',
            boxShadow: isDark
              ? '0 24px 64px rgba(0,0,0,0.6), 0 8px 24px rgba(0,0,0,0.4), inset 0 1px 0 rgba(255,255,255,0.1)'
              : '0 20px 56px rgba(26,22,20,0.18), 0 8px 24px rgba(26,22,20,0.1), inset 0 1px 0 #ffffff',
            overflow: 'hidden',
            zIndex: isMobile ? 300 : 100,
            animation: 'profileDropdownSlide 0.28s cubic-bezier(0.34, 1.56, 0.64, 1) both',
            transformOrigin: isMobile ? 'top left' : 'top right',
          }}>
            <div style={{
              padding: isMobile ? '12px 14px' : '14px 16px',
              borderBottom: isDark ? '1px solid rgba(255,255,255,0.08)' : `1px solid ${colors.rule}`,
              background: isDark ? 'rgba(255,255,255,0.02)' : 'rgba(0,0,0,0.01)',
            }}>
              <div style={{
                fontFamily: fonts.primary,
                fontSize: isMobile ? '0.82rem' : '0.85rem',
                fontWeight: 700,
                color: colors.accent,
              }}>
                {currentUser.displayName || currentUser.username}
              </div>
              {currentUser.displayName && (
                <div style={{
                  fontFamily: fonts.mono,
                  fontSize: '0.72rem',
                  color: colors.inkLight,
                  marginTop: '1px'
                }}>
                  @{currentUser.username}
                </div>
              )}
              <div style={{
                fontFamily: fonts.primary,
                fontSize: isMobile ? '0.68rem' : '0.72rem',
                color: colors.inkMuted,
                wordBreak: 'break-all',
                marginTop: '3px',
              }}>
                {currentUser.email}
              </div>
              {currentUser.bio && (
                <div style={{
                  fontFamily: fonts.primary,
                  fontSize: '0.75rem',
                  color: colors.inkLight,
                  fontStyle: 'italic',
                  borderTop: `1px solid ${colors.rule}`,
                  paddingTop: '6px',
                  marginTop: '6px',
                  lineHeight: '1.3'
                }}>
                  {currentUser.bio}
                </div>
              )}
            </div>
            <div style={{ padding: '6px', display: 'flex', flexDirection: 'column', gap: '2px' }}>
              {/* Listening Stats Link */}
              <button
                onClick={() => {
                  window.location.hash = '/stats'
                  setShowUserDropdown(false)
                }}
                style={{
                  width: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  padding: isMobile ? '9px 10px' : '10px 12px',
                  borderRadius: '8px',
                  border: 'none',
                  background: 'transparent',
                  color: colors.ink,
                  fontFamily: fonts.primary,
                  fontSize: isMobile ? '0.78rem' : '0.8rem',
                  fontWeight: 600,
                  textAlign: 'left',
                  cursor: 'pointer',
                  transition: 'all 200ms cubic-bezier(0.34, 1.56, 0.64, 1)',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = colors.accentSubtle
                  e.currentTarget.style.color = colors.accent
                  e.currentTarget.style.transform = 'scale(1.02) translateX(2px)'
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = 'transparent'
                  e.currentTarget.style.color = colors.ink
                  e.currentTarget.style.transform = 'scale(1) translateX(0)'
                }}
              >
                <BarChart3 size={isMobile ? 13 : 14} />
                Listening Stats
              </button>

              {/* Beloved Artists Link */}
              <button
                onClick={() => {
                  window.location.hash = '/artists'
                  setShowUserDropdown(false)
                }}
                style={{
                  width: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  padding: isMobile ? '9px 10px' : '10px 12px',
                  borderRadius: '8px',
                  border: 'none',
                  background: 'transparent',
                  color: colors.ink,
                  fontFamily: fonts.primary,
                  fontSize: isMobile ? '0.78rem' : '0.8rem',
                  fontWeight: 600,
                  textAlign: 'left',
                  cursor: 'pointer',
                  transition: 'all 200ms cubic-bezier(0.34, 1.56, 0.64, 1)',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = colors.accentSubtle
                  e.currentTarget.style.color = colors.accent
                  e.currentTarget.style.transform = 'scale(1.02) translateX(2px)'
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = 'transparent'
                  e.currentTarget.style.color = colors.ink
                  e.currentTarget.style.transform = 'scale(1) translateX(0)'
                }}
              >
                <Mic2 size={isMobile ? 13 : 14} />
                Beloved Artists
              </button>

              {/* Local Library Link */}
              <button
                onClick={() => {
                  window.location.hash = '/local-music'
                  setShowUserDropdown(false)
                }}
                style={{
                  width: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  padding: isMobile ? '9px 10px' : '10px 12px',
                  borderRadius: '8px',
                  border: 'none',
                  background: 'transparent',
                  color: colors.ink,
                  fontFamily: fonts.primary,
                  fontSize: isMobile ? '0.78rem' : '0.8rem',
                  fontWeight: 600,
                  textAlign: 'left',
                  cursor: 'pointer',
                  transition: 'all 200ms cubic-bezier(0.34, 1.56, 0.64, 1)',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = colors.accentSubtle
                  e.currentTarget.style.color = colors.accent
                  e.currentTarget.style.transform = 'scale(1.02) translateX(2px)'
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = 'transparent'
                  e.currentTarget.style.color = colors.ink
                  e.currentTarget.style.transform = 'scale(1) translateX(0)'
                }}
              >
                <FolderHeart size={isMobile ? 13 : 14} />
                Local Library
              </button>

              {/* Settings Link */}
              <button
                onClick={() => {
                  window.location.hash = '/settings'
                  setShowUserDropdown(false)
                }}
                style={{
                  width: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  padding: isMobile ? '9px 10px' : '10px 12px',
                  borderRadius: '8px',
                  border: 'none',
                  background: 'transparent',
                  color: colors.ink,
                  fontFamily: fonts.primary,
                  fontSize: isMobile ? '0.78rem' : '0.8rem',
                  fontWeight: 600,
                  textAlign: 'left',
                  cursor: 'pointer',
                  transition: 'all 200ms cubic-bezier(0.34, 1.56, 0.64, 1)',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = colors.accentSubtle
                  e.currentTarget.style.color = colors.accent
                  e.currentTarget.style.transform = 'scale(1.02) translateX(2px)'
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = 'transparent'
                  e.currentTarget.style.color = colors.ink
                  e.currentTarget.style.transform = 'scale(1) translateX(0)'
                }}
              >
                <Settings size={isMobile ? 13 : 14} />
                Settings
              </button>

              {/* Divider */}
              <div style={{
                height: '1px',
                background: isDark ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.06)',
                margin: '4px 6px',
              }} />

              {/* Sign Out Button */}
              <button
                onClick={handleSignOut}
                style={{
                  width: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  padding: isMobile ? '9px 10px' : '10px 12px',
                  borderRadius: '10px',
                  border: 'none',
                  background: 'transparent',
                  color: '#EF4444',
                  fontFamily: fonts.primary,
                  fontSize: isMobile ? '0.78rem' : '0.8rem',
                  fontWeight: 600,
                  textAlign: 'left',
                  cursor: 'pointer',
                  transition: 'all 200ms cubic-bezier(0.34, 1.56, 0.64, 1)',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = 'rgba(239, 68, 68, 0.12)'
                  e.currentTarget.style.transform = 'scale(1.02) translateX(3px)'
                  e.currentTarget.style.boxShadow = 'inset 0 1px 0 rgba(239,68,68,0.08)'
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = 'transparent'
                  e.currentTarget.style.transform = 'scale(1) translateX(0)'
                  e.currentTarget.style.boxShadow = 'none'
                }}
              >
                <LogOut size={isMobile ? 13 : 14} />
                Sign Out
              </button>
            </div>
          </div>
          <style>{`
            @keyframes profileDropdownSlide {
              from { opacity: 0; transform: translateY(-8px) scale(0.95); }
              to   { opacity: 1; transform: translateY(0) scale(1); }
            }
          `}</style>
        </>
      )}
    </div>
  )
}
