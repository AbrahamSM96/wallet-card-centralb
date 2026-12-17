import { PageHeader } from '@/components/molecules/page-header'
import { CardManagementPanel } from '@/components/organisms/card-management-panel'
import { CustomerActivityHistory } from '@/components/organisms/customer-activity-history'
import { CustomerCardSummary } from '@/components/organisms/customer-card-summary'
import { CustomerOrdersSection } from '@/components/organisms/customer-orders-section'
import { CustomerProfileForm } from '@/components/organisms/customer-profile-form'
import { CustomerStatusPanel } from '@/components/organisms/customer-status-panel'
import { RedeemForm } from '@/components/organisms/redeem-form'
import { ReissueClaimForm } from '@/components/organisms/reissue-claim-form'
import { StampForm } from '@/components/organisms/stamp-form'
import { cardGoal, nextRedeemableReward } from '@/domain/loyalty/reward-plan'
import type { OrderListRow } from '@/domain/orders/views'
import type { CustomerDetail } from '@/infrastructure/db/admin-dashboard'

export type RewardPlanTexts = {
  firstRewardText: string
  rewardText: string
  stampsPerReward: number
}

type CustomerDetailTemplateProps = {
  customer: CustomerDetail
  orders?: OrderListRow[]
  rewardPlan: RewardPlanTexts
  scanMode?: boolean
}

/**
 * Composes customer identity, stamp actions, claim tools, and audit history.
 *
 * @param props - Customer detail and reward plan.
 * @param props.customer - Customer and ledger data.
 * @param props.orders - Recent orders of the customer.
 * @param props.rewardPlan - Configured rewards and purchases per reward.
 * @param props.scanMode - Whether the customer came from the QR scanner.
 */
export function CustomerDetailTemplate({
  customer,
  orders = [],
  rewardPlan,
  scanMode = false,
}: CustomerDetailTemplateProps): React.JSX.Element {
  const card = customer.card
  const goal = cardGoal(rewardPlan.stampsPerReward)
  const nextReward = card
    ? nextRedeemableReward({
        firstRewardRedeemed: card.firstRewardRedeemed,
        stampCount: card.stampCount,
        stampsPerReward: rewardPlan.stampsPerReward,
      })
    : null
  const deactivated = customer.deactivatedAt !== null
  return (
    <div className="space-y-6">
      <PageHeader
        description="Agrega sellos, canjea premios y consulta movimientos."
        title="Detalle del cliente"
      />
      {deactivated ? (
        <CustomerStatusPanel
          customerId={customer.id}
          deactivatedAt={customer.deactivatedAt}
        />
      ) : null}
      <CustomerCardSummary customer={customer} goal={goal} />
      <CustomerProfileForm customer={customer} />
      {card && !deactivated ? (
        <div className="grid gap-5 lg:grid-cols-2">
          <section className="rounded-[24px] border border-cacao/20 bg-white p-5">
            <h2 className="mb-4 font-semibold">Agregar sello</h2>
            <StampForm
              cardId={card.id}
              customerId={customer.id}
              scanMode={scanMode}
            />
          </section>
          <section className="rounded-[24px] border border-cacao/20 bg-white p-5">
            <h2 className="mb-4 font-semibold">Canjear premio</h2>
            <RedeemForm
              cardId={card.id}
              customerId={customer.id}
              description={describeRedemption(
                nextReward,
                rewardPlan,
                card.stampCount
              )}
              enabled={nextReward !== null}
            />
          </section>
          <section className="rounded-[24px] border border-cacao/20 bg-white p-5 lg:col-span-2">
            <h2 className="mb-4 font-semibold">Link de reclamo</h2>
            <ReissueClaimForm cardId={card.id} customerId={customer.id} />
          </section>
        </div>
      ) : null}
      {deactivated ? null : (
        <CardManagementPanel
          cardId={card?.id ?? null}
          customerId={customer.id}
          platform={card?.platform ?? null}
          status={card?.status ?? null}
        />
      )}
      <CustomerOrdersSection orders={orders} />
      <CustomerActivityHistory customer={customer} />
      {deactivated ? null : (
        <CustomerStatusPanel customerId={customer.id} deactivatedAt={null} />
      )}
    </div>
  )
}

/**
 * Explains what the next redemption gives and what happens to the stamps.
 *
 * @param nextReward - Reward ready to redeem, or null when none is earned.
 * @param rewardPlan - Configured rewards and purchases per reward.
 * @param stampCount - Current cached stamp count.
 */
function describeRedemption(
  nextReward: 1 | 2 | null,
  rewardPlan: RewardPlanTexts,
  stampCount: number
): string {
  const goal = cardGoal(rewardPlan.stampsPerReward)
  if (nextReward === 1) {
    return `Premio 1: ${rewardPlan.firstRewardText}. Los sellos se conservan.`
  }
  if (nextReward === 2) {
    return `Premio 2: ${rewardPlan.rewardText}. Consume ${goal} sellos y conserva ${stampCount - goal} de remanente.`
  }
  return stampCount < rewardPlan.stampsPerReward
    ? `Premio 1 (${rewardPlan.firstRewardText}) al llegar a ${rewardPlan.stampsPerReward} sellos.`
    : `Premio 2 (${rewardPlan.rewardText}) al llegar a ${goal} sellos.`
}
