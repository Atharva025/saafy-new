import { Component } from 'react'
import { TriangleAlert, RotateCw, Home } from 'lucide-react'
import { Button } from '@/ui'

export default class ErrorBoundary extends Component {
    state = { error: null }

    static getDerivedStateFromError(error) {
        return { error }
    }

    reload = () => window.location.reload()

    goHome = () => {
        window.location.hash = '#/'
        window.location.reload()
    }

    render() {
        const { error } = this.state
        if (!error) return this.props.children
        return (
            <div className="sf-app fixed inset-0 z-[2000] grid place-items-center overflow-y-auto bg-sf-bg p-4 text-sf-fg">
                <div role="alert" className="sf-elevated w-full max-w-md rounded-sf-xl bg-sf-surface-1 p-7 text-center">
                    <span className="mx-auto grid size-14 place-items-center rounded-full bg-sf-accent-soft text-sf-accent">
                        <TriangleAlert size={24} aria-hidden="true" />
                    </span>
                    <h1 className="mt-4 text-xl font-bold">Something went wrong</h1>
                    <p className="mt-1.5 text-sm text-sf-fg-muted">This screen failed to load. Reloading usually fixes it.</p>
                    <div className="mt-6 flex flex-wrap justify-center gap-2">
                        <Button variant="primary" icon={RotateCw} onClick={this.reload}>Reload</Button>
                        <Button icon={Home} onClick={this.goHome}>Go home</Button>
                    </div>
                    <details className="mt-6 text-left text-xs text-sf-fg-subtle">
                        <summary className="cursor-pointer text-center">Technical details</summary>
                        <pre className="mt-3 max-h-40 overflow-auto whitespace-pre-wrap rounded-sf-md bg-sf-surface-2 p-3">{String(error)}</pre>
                    </details>
                </div>
            </div>
        )
    }
}
