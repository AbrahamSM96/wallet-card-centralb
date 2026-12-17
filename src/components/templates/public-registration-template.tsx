import { registerPublicCustomerAction } from '@/app/(public)/registro/actions'
import { StampStripPreview } from '@/components/molecules/stamp-strip-preview'
import { PublicCustomerRegistrationForm } from '@/components/organisms/public-customer-registration-form'
import { PublicShell } from '@/components/templates/public-shell'

type PublicRegistrationTemplateProps = {
  firstRewardText: string
  rewardText: string
  stampsPerReward: number
}

/**
 * Composes the public self-registration page and loyalty preview.
 *
 * @param props - Current public loyalty settings.
 * @param props.firstRewardText - Reward after the first row.
 * @param props.rewardText - Reward after the second row.
 * @param props.stampsPerReward - Purchases needed for each reward.
 */
export function PublicRegistrationTemplate({
  firstRewardText,
  rewardText,
  stampsPerReward,
}: PublicRegistrationTemplateProps): React.JSX.Element {
  return (
    <PublicShell>
      <div className="mb-7 text-center">
        <h1 className="text-2xl font-semibold">
          Tu tarjeta de sellos de Central Brownies
        </h1>
        <p className="mt-2 text-cacao">
          Con {stampsPerReward} compras recibes {firstRewardText} y con{' '}
          {stampsPerReward * 2}, {rewardText}.
        </p>
        <div className="mt-5">
          <StampStripPreview stamps={0} stampsPerReward={stampsPerReward} />
        </div>
      </div>
      <section className="rounded-[24px] border border-cacao/20 bg-white p-6 shadow-sm">
        <PublicCustomerRegistrationForm action={registerPublicCustomerAction} />
      </section>
    </PublicShell>
  )
}
