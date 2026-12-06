import type { ReactNode } from 'react'
import { Outlet, ScrollRestoration } from 'react-router'
import { useBankAutoSync } from '../../hooks/useBankAutoSync'
import { MoveDataOffer } from '../account/MoveDataOffer'
import { UpdatePrompt } from './UpdatePrompt'

/** Phone-width column. Full width on phones, centered on larger screens. */
export function PhoneColumn({ children }: { children: ReactNode }) {
  return <div className="mx-auto flex min-h-dvh w-full max-w-[430px] flex-col bg-paper sm:shadow-2xl">{children}</div>
}

export function RootLayout() {
  useBankAutoSync()
  return (
    <PhoneColumn>
      <Outlet />
      <MoveDataOffer />
      <UpdatePrompt />
      <ScrollRestoration />
    </PhoneColumn>
  )
}
