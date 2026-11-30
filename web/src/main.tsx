import { Component, StrictMode, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

/** A page that failed to draw (a broken saved team in the link, a bug): says so and offers a clean start instead of an
 * empty page. */
class Recover extends Component<{ children: ReactNode }, { error?: Error }> {
  state: { error?: Error } = {}
  static getDerivedStateFromError(error: Error) { return { error } }
  render() {
    if (!this.state.error) return this.props.children
    const ru = !/^en/.test(navigator.language)
    return (
      <div style={{ maxWidth: 560, margin: '80px auto', padding: 24, background: 'rgba(255,255,255,.9)', borderRadius: 12, color: '#1d2840', fontFamily: 'system-ui, sans-serif' }}>
        <h2 style={{ marginTop: 0 }}>{ru ? 'Страница не смогла отрисоваться' : 'The page could not be drawn'}</h2>
        <p>{ru ? 'Скорее всего, сохранённый в ссылке отряд повреждён. Можно начать заново с пресета по умолчанию.' : 'The team saved in the link is probably broken. You can start again from the default preset.'}</p>
        <p style={{ fontSize: 12, opacity: 0.7 }}>{this.state.error.message}</p>
        <button onClick={() => { history.replaceState(null, '', location.pathname); location.reload() }}>{ru ? 'Начать заново' : 'Start again'}</button>
      </div>
    )
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Recover>
      <App />
    </Recover>
  </StrictMode>,
)
