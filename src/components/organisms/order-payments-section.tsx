import { OrderPaymentForm } from '@/components/organisms/order-payment-form'
import { OrderPaymentRow } from '@/components/organisms/order-payment-row'
import { acceptsPayments } from '@/domain/orders/order'
import type { OrderPayment, OrderStatus } from '@/domain/orders/types'

type OrderPaymentsSectionProps = {
  orderId: string
  payments: OrderPayment[]
  status: OrderStatus
}

/**
 * Payments of an order: the list with delete, and the form to add one.
 *
 * @param props - Order identifier, its payments, and its status.
 * @param props.orderId - Order identifier.
 * @param props.payments - Payments recorded on the order.
 * @param props.status - Current order status.
 */
export function OrderPaymentsSection({
  orderId,
  payments,
  status,
}: OrderPaymentsSectionProps): React.JSX.Element {
  const canChange = acceptsPayments(status)

  return (
    <div className="space-y-5">
      {payments.length === 0 ? (
        <p className="text-sm text-cacao">Aún no hay pagos registrados.</p>
      ) : (
        <ul>
          {payments.map((payment) => (
            <OrderPaymentRow
              canDelete={canChange}
              key={payment.id}
              orderId={orderId}
              payment={payment}
            />
          ))}
        </ul>
      )}
      {canChange ? (
        <OrderPaymentForm orderId={orderId} />
      ) : (
        <p className="text-sm text-cacao">
          Un pedido cancelado no admite pagos.
        </p>
      )}
    </div>
  )
}
