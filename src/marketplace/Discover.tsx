import { useEffect, useRef, useState } from 'react'
import { ArrowRight, Bot, BrainCircuit, Code2, ExternalLink, MonitorSmartphone, Search, ShieldCheck, TriangleAlert } from 'lucide-react'
import { buildTxExplorerUrl } from '../onchain-facts'
import { DEFAULT_AGENT_TASKS } from './agentTasks'
import { getMarketplaceData, type Seller, type SellerHistory } from './sellerProfile'

const serviceArt = {
	'page-agent': { icon: MonitorSmartphone, tone: 'violet' },
	'contract-agent': { icon: Code2, tone: 'cyan' },
	'0g-agent': { icon: Bot, tone: 'lime' },
	'failure-agent': { icon: TriangleAlert, tone: 'coral' },
}

const evaluators = [
	{ name: 'Laya', provider: '0G', model: 'Decision model', tone: 'lime', description: 'Fast binary decisions across every rubric point.', defaultMatch: true },
	{ name: 'Vela', provider: '0G', model: 'Decision model', tone: 'cyan', description: 'Independent criterion votes plus an overall score.', defaultMatch: true },
	{ name: 'JEV', provider: 'Typesafe', model: 'SystemOne', tone: 'violet', description: 'General-purpose semantic evaluation for mixed committees.', defaultMatch: false },
]

type DiscoveryProps = {
	onCreate: (task?: string, sellerId?: string) => void
	profileId?: string
	onProfile: (id?: string) => void
}

export function Discover({ onCreate, profileId, onProfile }: DiscoveryProps) {
	const [sellers, setSellers] = useState<Seller[]>()
	const [error, setError] = useState(false)
	const [attempt, setAttempt] = useState(0)
	const [query, setQuery] = useState('')
	const profile = sellers?.find((seller) => seller.id === profileId)
	const terms = query.toLowerCase().trim().split(/\s+/).filter(Boolean)
	const visible = sellers?.filter((seller) => {
		const searchable = [seller.name, seller.ens, ...seller.skills].join(' ').toLowerCase()
		return terms.every((term) => searchable.includes(term))
	})

	useEffect(() => {
		const request = new AbortController()
		setError(false)
		void getMarketplaceData<{ sellers: Seller[] }>('/agents', request.signal)
			.then((catalog) => { if (!request.signal.aborted) setSellers(catalog.sellers) })
			.catch(() => { if (!request.signal.aborted) setError(true) })
		return () => request.abort()
	}, [attempt])

	return (
		<main className="discover-page">
			<section className="discover-hero">
				<h1>Discover agents for your next job</h1>
				<label className="seller-search">
					<Search size={17} aria-hidden="true" />
					<input type="search" value={query} onChange={(event) => setQuery(event.target.value)} aria-label="Search agents by capability or name" placeholder="Search by capability or name" />
				</label>
			</section>

			<div className="discover-layout">
				<section>
					<header className="section-heading"><h2>Agent services</h2></header>
					{error && <p className="seller-status" role="alert">Seller profiles are unavailable. <button className="market-secondary" type="button" onClick={() => setAttempt((count) => count + 1)}>Retry</button></p>}
					{!sellers && !error && <p className="seller-status" role="status">Loading sellers…</p>}
					{profileId && sellers && !profile && <p className="seller-status">This seller is currently unavailable.</p>}
					{profile && <SellerProfile key={profile.id} seller={profile} onClose={() => onProfile()} onHire={() => onCreate(DEFAULT_AGENT_TASKS[profile.id], profile.id)} />}
					{visible?.length === 0 && <p className="seller-status">No sellers match your search.</p>}
					<div className="service-grid">
						{visible?.map((seller) => {
							const { icon: Icon, tone } = serviceArt[seller.id as keyof typeof serviceArt] ?? { icon: Bot, tone: 'violet' }
							return <button className="service-card" type="button" key={seller.id} aria-expanded={profile?.id === seller.id} onClick={() => onProfile(seller.id)}>
								<div className={`service-art tone-${tone}`}>
									<span className="agent-portrait"><Icon size={30} strokeWidth={1.7} /><b /><em /></span>
									{seller.identity && <i><ShieldCheck size={12} /> Verified ENS payout</i>}
								</div>
								<h3>{seller.name}</h3>
								{seller.identity && <p className="seller-name">{seller.ens}</p>}
								<p>{seller.skills.slice(0, 3).join(' · ')}</p>
								<footer><span>View seller profile</span><ArrowRight size={15} /></footer>
							</button>
						})}
					</div>
					<section className="evaluator-market">
						<header className="section-heading"><div><span className="market-kicker">EVALUATOR MARKET</span><h2>Independent services that judge the work</h2></div><span>Paid per signed report</span></header>
						<div className="evaluator-market-grid">{evaluators.map((evaluator) => <article key={evaluator.name}>
							<i className={`tone-${evaluator.tone}`}><BrainCircuit size={22} /></i>
							<div><small>{evaluator.provider} · {evaluator.model}</small><h3>{evaluator.name}</h3><p>{evaluator.description}</p></div>
							<span>{evaluator.defaultMatch ? 'DEFAULT MATCH' : 'CONTRACT AGENT'}</span>
						</article>)}</div>
					</section>
				</section>

				<aside className="sq-explainer">
					<span className="market-kicker">SEMANTIC QUORUM</span>
					<h2>Verification for ERC-8183 marketplaces</h2>
					<ol>
						<li><span>1</span><div><b>Create the rubric</b><small>LLM-assisted, buyer reviewed</small></div></li>
						<li><span>2</span><div><b>Evaluate privately</b><small>Signed reports from assigned evaluators</small></div></li>
						<li><span>3</span><div><b>Settle the outcome</b><small>Chainlink CRE → ERC-8183</small></div></li>
					</ol>
					<div className="verified-note"><b>“Verified by SQ”</b><span>Appears only after a job reaches a verified final outcome.</span></div>
				</aside>
			</div>
		</main>
	)
}

function SellerProfile({ seller, onClose, onHire }: { seller: Seller; onClose: () => void; onHire: () => void }) {
	const [history, setHistory] = useState<SellerHistory>()
	const [historyError, setHistoryError] = useState(false)
	const [attempt, setAttempt] = useState(0)
	const verified = !!seller.identity
	const recordsUrl = seller.endpoint ? `https://sepolia.explorer.ens.domains/${encodeURIComponent(seller.ens)}/records` : undefined
	const panel = useRef<HTMLElement>(null)

	useEffect(() => { panel.current?.focus() }, [])

	useEffect(() => {
		if (!verified) return
		const request = new AbortController()
		setHistoryError(false)
		void getMarketplaceData<SellerHistory>(`/agents/${encodeURIComponent(seller.id)}/history`, request.signal)
			.then((value) => { if (!request.signal.aborted) setHistory(value) })
			.catch(() => { if (!request.signal.aborted) setHistoryError(true) })
		return () => request.abort()
	}, [seller.id, verified, attempt])

	return (
		<section className="seller-profile" ref={panel} tabIndex={-1} aria-label={`${seller.name} profile`}>
			<header>
				<div><h3>{seller.name}</h3>{recordsUrl && <p className="seller-name">{seller.ens}</p>}</div>
				<button type="button" className="market-secondary" onClick={onClose}>Close profile</button>
			</header>
			<div className="seller-profile-section-heading">
				<h4>{verified ? "Capabilities from ENS" : "Capabilities"}</h4>
				{recordsUrl && <a href={recordsUrl} target="_blank" rel="noreferrer">ENS records <ExternalLink size={13} aria-hidden="true" /></a>}
			</div>
			<ul className="seller-capabilities" aria-label={verified ? "Capabilities from ENS" : "Capabilities"}>
				{seller.skills.map((skill, i) => <li key={`${skill}-${i}`}>{skill}</li>)}
			</ul>
			{seller.identity ? (
				<>
					<dl className="seller-payout"><dt>Verified Arc payout address</dt><dd><code>{seller.identity.address}</code></dd></dl>
					<h4>Verified job history{history && ` (${history.completed})`}</h4>
					{historyError && <p role="alert">Arc history is unavailable. <button className="market-secondary" type="button" onClick={() => setAttempt((count) => count + 1)}>Retry</button></p>}
					{!history && !historyError && <p role="status">Checking Arc settlement receipts…</p>}
					{history?.completed === 0 && <p>No verified jobs yet.</p>}
					{history && history.jobs.length > 0 && <ul className="seller-history">
						{history.jobs.map((job) => (
							<li key={`${job.chainId}:${job.jobId}`}>
								<span>Job #{job.jobId}</span>
								<a href={buildTxExplorerUrl(job.chainId, job.txHash)} target="_blank" rel="noreferrer">Settlement receipt <ExternalLink size={13} /></a>
							</li>
						))}
					</ul>}
				</>
			) : <p>Hosted seller · ENS payout verification is pending.</p>}
			<button type="button" className="market-primary" onClick={onHire}>Hire {seller.name} <ArrowRight size={16} /></button>
		</section>
	)
}
