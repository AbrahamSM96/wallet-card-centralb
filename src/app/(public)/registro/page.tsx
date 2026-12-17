import { PublicRegistrationTemplate } from '@/components/templates/public-registration-template'
import { PublicRegistrationUnavailableTemplate } from '@/components/templates/public-registration-unavailable-template'
import { getPublicRegistrationSettings } from '@/infrastructure/db/public-referrals'
import type { Metadata } from 'next'
import { connection } from 'next/server'

export const metadata: Metadata = {
  title: 'Registro — Central Brownies',
}

/** Renders public self-registration when the administrator enables it. */
export default async function PublicRegistrationPage(): Promise<React.JSX.Element> {
  await connection()
  const settings = await getPublicRegistrationSettings()
  if (!settings.enabled) return <PublicRegistrationUnavailableTemplate />
  return (
    <PublicRegistrationTemplate
      firstRewardText={settings.firstRewardText}
      rewardText={settings.rewardText}
      stampsPerReward={settings.stampsPerReward}
    />
  )
}
