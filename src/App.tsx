import { HashRouter } from 'react-router-dom'
import { AppRoutes } from './app/AppRoutes'

// HashRouter: GitHub Pages hat keine Server-Rewrites.
export default function App() {
  return (
    <HashRouter>
      <AppRoutes />
    </HashRouter>
  )
}
