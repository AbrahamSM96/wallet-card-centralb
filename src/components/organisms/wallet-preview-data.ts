import type { WalletCard } from '@/domain/loyalty/wallet-provider'
import {
  ApplePassBuilder,
  type ApplePassJson,
} from '@/infrastructure/wallet/apple/apple-pass-builder'
import {
  type GoogleLoyaltyClass,
  type GoogleLoyaltyObject,
  GoogleLoyaltyObjectBuilder,
} from '@/infrastructure/wallet/google/google-loyalty-object-builder'

export type SettingsPreviewValues = {
  birthdayPromoText: string
  firstRewardText: string
  rewardText: string
  stampsPerReward: number
  storeLatitude: number
  storeLongitude: number
  storeName: string
  storeRelevantText: string
}

export type WalletPreviewState = {
  birthdayPromoActive: boolean
  stamps: number
}

export type WalletPreviewModels = {
  apple: ApplePassJson
  card: WalletCard
  googleClass: GoogleLoyaltyClass
  googleObject: GoogleLoyaltyObject
}

export type LivePreviewField = keyof Pick<
  SettingsPreviewValues,
  | 'birthdayPromoText'
  | 'firstRewardText'
  | 'rewardText'
  | 'stampsPerReward'
  | 'storeRelevantText'
>

/**
 * Applies one raw form value while retaining the last valid row size.
 *
 * @param current - Current live preview settings.
 * @param field - Changed preview field.
 * @param value - Raw form value.
 */
export function updateSettingsPreview(
  current: SettingsPreviewValues,
  field: LivePreviewField,
  value: string
): SettingsPreviewValues {
  if (field === 'stampsPerReward') {
    const stampsPerReward = Number(value)
    return Number.isInteger(stampsPerReward) &&
      stampsPerReward >= 1 &&
      stampsPerReward <= 12
      ? { ...current, stampsPerReward }
      : current
  }
  return { ...current, [field]: value }
}

/**
 * Runs both production builders against deterministic preview card data.
 *
 * @param settings - Live settings form values.
 * @param state - Preview-only stamp and birthday controls.
 * @param appUrl - Public application base URL supplied by the server page.
 */
export function createWalletPreviewModels(
  settings: SettingsPreviewValues,
  state: WalletPreviewState,
  appUrl: string
): WalletPreviewModels {
  const baseUrl = appUrl.replace(/\/$/, '')
  const card: WalletCard = {
    accountName: 'Cliente de ejemplo',
    appleAuthToken: 'preview-apple-auth-token',
    birthdayPromoActive: state.birthdayPromoActive,
    birthdayPromoText: settings.birthdayPromoText,
    cardId: 'preview-card',
    firstRewardRedeemed: false,
    firstRewardText: settings.firstRewardText,
    platform: null,
    publicCode: 'CB-0000',
    referralUrl: `${baseUrl}/r/CB-0000`,
    rewardText: settings.rewardText,
    stampCount: state.stamps,
    stampsPerReward: settings.stampsPerReward,
    status: 'active',
    storeLatitude: settings.storeLatitude,
    storeLongitude: settings.storeLongitude,
    storeName: settings.storeName,
    storeRelevantText: settings.storeRelevantText,
  }
  const googleBuilder = new GoogleLoyaltyObjectBuilder({
    card,
    classId: 'preview.central_brownies',
    issuerId: 'preview',
    logoUrl: `${baseUrl}/brand/google-logo.png`,
    stripBaseUrl: baseUrl,
  })
  const apple = new ApplePassBuilder({
    appUrl: baseUrl,
    card,
    passTypeIdentifier: 'pass.preview.central-brownies',
    teamIdentifier: 'PREVIEW123',
  }).build()
  return {
    apple,
    card,
    googleClass: googleBuilder.buildClass(),
    googleObject: googleBuilder.buildObject(),
  }
}
