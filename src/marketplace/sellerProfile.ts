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

export type SellerHistory = {
	completed: number
	jobs: { jobId: string; chainId: number; txHash: string }[]
}

export async function getMarketplaceData<T>(path: string, signal: AbortSignal): Promise<T> {
	const response = await fetch(`${COORDINATOR}${path}`, { signal })
	if (!response.ok) throw new Error(`Coordinator answered ${response.status}`)
	return response.json() as Promise<T>
}
