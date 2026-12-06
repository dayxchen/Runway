import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router/dom'
import './index.css'
import { initAuth } from './lib/auth'
import { initTheme } from './lib/theme'
import { router } from './router'

initTheme()

// Read the saved sign-in first, so the first screen loads from the right place.
void initAuth().finally(() => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <RouterProvider router={router} />
    </StrictMode>,
  )
})
