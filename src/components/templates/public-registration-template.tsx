import { registerPublicCustomerAction } from '@/app/(public)/registro/actions'
import { StampStripPreview } from '@/components/molecules/stamp-strip-preview'
import { PublicCustomerRegistrationForm } from '@/components/organisms/public-customer-registration-form'
import { PublicShell } from '@/components/templates/public-shell'

type PublicRegistrationTemplateProps = {
  goal: number
  rewardText: string
}

/**
 * Composes the public self-registration page and loyalty preview.
 *
 * @param props - Current public loyalty settings.
 * @param props.goal - Number of stamps required for the reward.
 * @param props.rewardText - Current reward description.
 */
export function PublicRegistrationTemplate({
  goal,
  rewardText,
}: PublicRegistrationTemplateProps): React.JSX.Element {
  return (
    <PublicShell>
      <div className="mb-7 text-center">
        <h1 className="text-2xl font-semibold">
          Tu tarjeta de sellos de Central Brownies
        </h1>
        <p className="mt-2 text-cacao">
          Junta {goal} sellos y recibe {rewardText}.
        </p>
        <div className="mt-5">
          <StampStripPreview goal={goal} stamps={0} />
        </div>
      </div>
      <section className="rounded-[24px] border border-cacao/20 bg-white p-6 shadow-sm">
        <PublicCustomerRegistrationForm action={registerPublicCustomerAction} />
      </section>
    </PublicShell>
  )
}
