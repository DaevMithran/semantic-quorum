// Outputs public ENS record values. Signing keys come from the coordinator configuration.
import { randomBytes } from 'node:crypto'
import { privateKeyToAccount } from 'viem/accounts'
import { namehash, normalize } from 'viem/ens'
import { loadCatalog } from '../src/catalog.ts'
import { loadConfig } from '../src/config.ts'
import { sellerBindingData } from '../src/ens.ts'

const sellerId = process.argv[2]
const cfg = loadConfig()
const seller = loadCatalog(cfg.agentsFile).sellers.find((entry) => entry.id === sellerId)
if (!cfg.deals || !seller?.endpoint) {
	throw new Error('usage: bun run scripts/seller-ens-binding.ts <seller-id> (configure Arc and the seller catalog endpoint first)')
}
const provider = privateKeyToAccount(cfg.sellerKeys[seller.id] ?? cfg.deals.sellerKey)
const validAfter = Math.floor(Date.now() / 1000)
const binding = { nonce: `0x${randomBytes(32).toString('hex')}` as const, validAfter, validUntil: validAfter + 7 * 24 * 60 * 60 }
const signature = await provider.signTypedData(sellerBindingData(cfg.deals, namehash(normalize(seller.ens)), provider.address, binding))
console.log(JSON.stringify({
	name: seller.ens,
	records: {
		'sq.chain': String(cfg.deals.chainId),
		'sq.settlement': provider.address,
		'sq.endpoint': seller.endpoint,
		'sq.capabilities': JSON.stringify(seller.skills),
		'sq.binding': JSON.stringify({ ...binding, signature }),
	},
}, null, 2))
