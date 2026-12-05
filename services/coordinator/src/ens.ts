import { type Address, createPublicClient, type Hex, hashTypedData, http, isAddressEqual, verifyTypedData, zeroAddress } from 'viem'
import { sepolia } from 'viem/chains'
import { namehash, normalize } from 'viem/ens'
import { z } from 'zod'
import type { Seller } from './catalog.ts'

const address = z.string().regex(/^0x[0-9a-fA-F]{40}$/).transform((value) => value as Address)
const signature = z.string().regex(/^0x[0-9a-fA-F]{128}([0-9a-fA-F]{2})?$/).transform((value) => value as Hex)
const bindings = z.object({
	nonce: z.string().regex(/^0x[0-9a-fA-F]{64}$/).transform((value) => value as Hex),
	validAfter: z.number().int().nonnegative().safe(),
	validUntil: z.number().int().positive().safe(),
	signature,
})
const skills = z.array(z.string().trim().min(1).max(80)).min(1).max(32)

export const sellerBindingTypes = {
	SellerBinding: [
		{ name: 'sellerNamehash', type: 'bytes32' },
		{ name: 'provider', type: 'address' },
		{ name: 'validAfter', type: 'uint64' },
		{ name: 'validUntil', type: 'uint64' },
		{ name: 'nonce', type: 'bytes32' },
	],
} as const

export type SellerBinding = z.infer<typeof bindings>
export type SellerIdentity = {
	address: Address
	namehash: Hex
	bindingHash: Hex
	binding: SellerBinding
	sepoliaBlock: string
}
export type ResolvedSeller = Seller & { endpoint: string; identity: SellerIdentity }

export const sellerBindingData = (arc: { chainId: number; controller: Address }, sellerNamehash: Hex, provider: Address, binding: Omit<SellerBinding, 'signature'>) => ({
	domain: { name: 'Semantic Quorum Seller Binding', version: '1', chainId: arc.chainId, verifyingContract: arc.controller },
	types: sellerBindingTypes,
	primaryType: 'SellerBinding',
	message: { sellerNamehash, provider, validAfter: BigInt(binding.validAfter), validUntil: BigInt(binding.validUntil), nonce: binding.nonce },
} as const)

export const sellerCommitment = (identity: Pick<SellerIdentity, 'namehash' | 'bindingHash'>) => `[sq-ens:${identity.namehash}:${identity.bindingHash}]`

type EnsRecords = {
	blockNumber: () => Promise<bigint>
	text: (name: string, key: string, blockNumber: bigint) => Promise<string | null>
}

export const makeSellerResolver = (
	records: EnsRecords,
	arc: { chainId: number; controller: Address },
	hostedProvider: (sellerId: string) => Address | undefined,
	now = Date.now,
) => async (seller: Seller): Promise<ResolvedSeller> => {
	const expected = hostedProvider(seller.id)
	if (!seller.endpoint || !expected) throw new Error('seller has no configured hosted worker')
	const name = normalize(seller.ens)
	const block = await records.blockNumber()
	const [chainId, payout, endpoint, capabilities, proof] = await Promise.all(
		['sq.chain', 'sq.settlement', 'sq.endpoint', 'sq.capabilities', 'sq.binding'].map((key) => records.text(name, key, block)),
	)
	if (chainId !== String(arc.chainId)) throw new Error('seller payout is on the wrong chain')
	if (endpoint !== seller.endpoint) throw new Error('seller endpoint does not match the hosted worker')
	const provider = address.parse(payout)
	if (isAddressEqual(provider, zeroAddress) || !isAddressEqual(provider, expected)) throw new Error('seller payout does not match the hosted signer')
	const binding = bindings.parse(JSON.parse(proof ?? 'null'))
	const timestamp = Math.floor(now() / 1000)
	if (binding.validAfter > timestamp || timestamp >= binding.validUntil) throw new Error('seller payout binding is outside its validity period')
	const hash = namehash(name)
	const data = sellerBindingData(arc, hash, provider, binding)
	if (!await verifyTypedData({ ...data, address: provider, signature: binding.signature })) throw new Error('seller payout binding signature is invalid')
	return {
		...seller,
		ens: name,
		endpoint,
		skills: skills.parse(JSON.parse(capabilities ?? 'null')),
		identity: { address: provider, namehash: hash, bindingHash: hashTypedData(data), binding, sepoliaBlock: block.toString() },
	}
}

export const makeSepoliaRecords = (rpcUrl: string): EnsRecords => {
	// Only hosted seller records are accepted. Do not let a resolver direct the coordinator to arbitrary CCIP gateways.
	const client = createPublicClient({ chain: sepolia, transport: http(rpcUrl), ccipRead: false })
	return {
		blockNumber: () => client.getBlockNumber(),
		text: (name, key, blockNumber) => client.getEnsText({ name, key, blockNumber, strict: true }),
	}
}
