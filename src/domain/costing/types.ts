export const SUPPLY_KINDS = [
  'ingredient',
  'packaging',
  'decoration',
  'other',
] as const

export type SupplyKind = (typeof SUPPLY_KINDS)[number]

export const BASE_UNITS = ['g', 'ml', 'pc'] as const

export type BaseUnit = (typeof BASE_UNITS)[number]

export const PURCHASE_UNITS = ['kg', 'g', 'l', 'ml', 'pc'] as const

export type PurchaseUnit = (typeof PURCHASE_UNITS)[number]

export type Supply = {
  active: boolean
  baseUnit: BaseUnit
  createdAt: Date
  id: string
  kind: SupplyKind
  name: string
  notes: string | null
  purchasePriceCents: number
  purchaseQuantity: number
  purchaseUnit: PurchaseUnit
  updatedAt: Date
}

export type SupplyWriteInput = Omit<Supply, 'createdAt' | 'id' | 'updatedAt'>

export type SupplyPriceHistoryEntry = {
  id: string
  purchasePriceCents: number
  purchaseQuantity: number
  purchaseUnit: PurchaseUnit
  recordedAt: Date
  supplyId: string
}

export type Preparation = {
  active: boolean
  createdAt: Date
  id: string
  name: string
  notes: string | null
  updatedAt: Date
  wastePercent: number
  yieldLabel: string
  yieldQuantity: number
  yieldUnit: BaseUnit
}

export type PreparationWriteInput = Omit<
  Preparation,
  'createdAt' | 'id' | 'updatedAt'
>

export type PreparationItem = {
  id: string
  preparationId: string
  quantity: number
  supplyId: string
}

export type PreparationItemInput = {
  quantity: number
  supplyId: string
}

export type PreparationWriteWithItems = PreparationWriteInput & {
  items: PreparationItemInput[]
}

export type ProductRecipeItem = {
  id: string
  preparationId: string | null
  productId: string
  quantity: number
  supplyId: string | null
}

export type ProductRecipeItemInput = {
  preparationId: string | null
  quantity: number
  supplyId: string | null
}

export type CostingSettings = {
  minMarginPercent: number
  overheadPercent: number
}

export type PreparationCostLine = {
  lineCostCents: number
  quantity: number
  supplyActive: boolean
  supplyId: string
  supplyName: string
  unit: BaseUnit
  unitCostCents: number
}

export type PreparationCost = {
  incomplete: boolean
  lines: PreparationCostLine[]
  totalCostCents: number
  unitCostCents: number
}

export type RecipeCostLine = {
  inactive: boolean
  kind: 'preparation' | 'supply'
  lineCostCents: number
  name: string
  quantity: number
  referenceId: string
  unit: BaseUnit
  unitCostCents: number
}

export type ProductCostSource = 'manual' | 'missing' | 'recipe'

export type ProductCostSummary = {
  breakdown: RecipeCostLine[]
  calculatedCostCents: number | null
  costCents: number | null
  costSource: ProductCostSource
  incomplete: boolean
  lowMargin: boolean
  margin: number | null
  profitCents: number | null
}
