import type { Address } from 'viem'
import { COORDINATOR } from '../town/sources'

export type Seller = {
	id: string
	ens: string
	name: string
	model: string
	runtime: string
	skills: string[]
	endpoint?: string
	evaluatorIds?: string[]
	identity?: { address: Address }
}

export type Judge = {
	evaluatorId: string
	profileId: string
	model: string
	provider?: '0g' | 'jev' | 'openrouter'
	name?: string
	description?: string
	defaultSelected?: boolean
}

export type MarketplaceCatalog = { sellers: Seller[]; judges: Judge[] }

export const evaluatorProviderLabel = (provider: Judge['provider']) =>
	provider === 'openrouter' ? 'OpenRouter' : provider === 'jev' ? 'Typesafe JEV' : '0G Private Computer'

export type SellerHistory = {
	completed: number
	jobs: { jobId: string; chainId: number; txHash: string }[]
}

export async function getMarketplaceData<T>(path: string, signal: AbortSignal): Promise<T> {
	const response = await fetch(`${COORDINATOR}${path}`, { signal })
	if (!response.ok) throw new Error(`Coordinator answered ${response.status}`)
	return response.json() as Promise<T>
}
