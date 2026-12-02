import { z } from 'zod'

import { customerRegistrationSchema } from './customer-registration'

export const referralRegistrationSchema = customerRegistrationSchema.extend({
  referrerPublicCode: z
    .string()
    .regex(/^CB-[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{4}$/),
})
