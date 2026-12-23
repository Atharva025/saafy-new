import { createContext, useContext, useState } from 'react'
import { CheckCircle2, CircleAlert, TriangleAlert, Info, X } from 'lucide-react'

const ToastContext = createContext()

export const useToast = () => {
    const context = useContext(ToastContext)
    if (!context) {
        throw new Error('useToast must be used within ToastProvider')
    }
    return context
}

export function ToastProvider({ children }) {
    const [toasts, setToasts] = useState([])

    const addToast = (message, options = {}) => {
        const id = Date.now() + Math.random()
        const toast = {
            id,
            message,
            type: options.type || 'info', // info, success, error, warning
            duration: options.duration || 3000,
            action: options.action,
            onUndo: options.onUndo,
        }

        setToasts(prev => [...prev, toast])

        if (toast.duration !== Infinity) {
            setTimeout(() => {
                removeToast(id)
            }, toast.duration)
        }

        return id
    }

    const removeToast = (id) => {
        setToasts(prev => prev.filter(toast => toast.id !== id))
    }

    const success = (message, options) => addToast(message, { ...options, type: 'success' })
    const error = (message, options) => addToast(message, { ...options, type: 'error' })
    const info = (message, options) => addToast(message, { ...options, type: 'info' })
    // Older call sites use show(title, message, type)
    const show = (title, message, type = 'info') => addToast(message ? `${title}: ${message}` : title, { type })
    const warning = (message, options) => addToast(message, { ...options, type: 'warning' })

    return (
        <ToastContext.Provider value={{ addToast, removeToast, success, error, info, warning, show }}>
            {children}
            <ToastContainer toasts={toasts} removeToast={removeToast} />
        </ToastContext.Provider>
    )
}

const KINDS = {
    success: { icon: CheckCircle2, tone: 'text-sf-success' },
    error: { icon: CircleAlert, tone: 'text-sf-danger' },
    warning: { icon: TriangleAlert, tone: 'text-sf-warning' },
    info: { icon: Info, tone: 'text-sf-accent' },
}

function ToastContainer({ toasts, removeToast }) {
    return (
        <div aria-live="polite" className="sf-app pointer-events-none fixed left-1/2 top-[calc(1.25rem+env(safe-area-inset-top,0px))] z-[9999] flex w-max max-w-[92vw] -translate-x-1/2 flex-col items-center gap-2">
            {toasts.map(toast => (
                <Toast key={toast.id} toast={toast} onClose={() => removeToast(toast.id)} />
            ))}
        </div>
    )
}

function Toast({ toast, onClose }) {
    const { icon: Icon, tone } = KINDS[toast.type] || KINDS.info

    return (
        <div role={toast.type === 'error' ? 'alert' : 'status'} className="sf-glass-strong pointer-events-auto flex max-w-[min(92vw,26rem)] items-center gap-2.5 rounded-sf-lg py-2.5 pl-3.5 pr-2 text-sf-fg animate-[sf-rise_var(--sf-dur-3)_var(--sf-ease)]">
            <Icon size={18} className={`shrink-0 ${tone}`} aria-hidden="true" />
            <span className="min-w-0 text-[13px] font-medium leading-snug">{toast.message}</span>
            {toast.onUndo && (
                <button type="button" onClick={() => { toast.onUndo(); onClose() }} className="shrink-0 cursor-pointer rounded-full px-2.5 py-1 text-xs font-bold text-sf-accent hover:bg-sf-accent-soft">
                    Undo
                </button>
            )}
            <button type="button" onClick={onClose} aria-label="Dismiss" className="grid size-6 shrink-0 cursor-pointer place-items-center rounded-full text-sf-fg-subtle hover:bg-sf-surface-2 hover:text-sf-fg">
                <X size={14} aria-hidden="true" />
            </button>
        </div>
    )
}
