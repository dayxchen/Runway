import { useCallback } from 'react'
import { useLocation, useNavigate } from 'react-router'

/**
 * Goes back in history, or to `fallback` when this page was opened directly
 * (deep link, home-screen launch) and there's nothing to go back to.
 */
export function useGoBack(fallback = '/') {
  const navigate = useNavigate()
  const location = useLocation()

  return useCallback(() => {
    // The first history entry of a session has the key "default".
    if (location.key === 'default') navigate(fallback, { replace: true })
    else navigate(-1)
  }, [fallback, location.key, navigate])
}
