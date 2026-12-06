// Everything around the town: scoreboard, receipt tape, job ticket, detail card.

import { motion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import { Maximize2, Minimize2 } from 'lucide-react'
import { lintCriterion, LIMITS } from './lint'
import { COORDINATOR } from './sources'
import { scorecardFrom, short, txUrl, type TownState } from './state'
import type { Criterion, Policy, Receipt } from './types'

const pct = (bps: number) => `${Math.round(bps / 100)}%`

const modelNames: Record<string, string> = { jev: 'JEV', lingdt: 'LingDT', laya: 'Laya', vela: 'Vela', decider: 'Decider' }

const modelName = (id: string) => {
	const label = id.split('.')[0]?.replace(/-\d+$/, '') ?? id
	return modelNames[label] ?? label
}

const outcomeLabels: Record<string, string> = {
	PASS: 'Draft passed',
	REVISE: 'Revision requested',
	ACCEPT: 'Accepted',
	REJECT: 'Rejected',
	WAITING: 'Waiting for valid reports',
	running: 'CRE checking reports',
	unavailable: 'Evaluation unavailable',
	NO_ACTION: 'No verdict issued',
}

export const Scoreboard = ({ s, round = s.pages ? s.pages - 1 : s.round, minimized, onToggle, compact }: { s: TownState; round?: number; minimized?: boolean; onToggle?: () => void; compact?: boolean }) => {
	const attempt = s.attempts[round]
	const failed = attempt?.judges.some((judge) => judge?.state === 'failed')
	const outcome = attempt?.status
	const hasVerdict = outcome && ['PASS', 'REVISE', 'ACCEPT', 'REJECT'].includes(outcome)
	const unavailable = outcome === 'unavailable' || (failed && !hasVerdict)
	const label = unavailable ? outcomeLabels.unavailable : outcome ? outcomeLabels[outcome] ?? outcome : s.pages ? 'Waiting for reports' : 'Waiting for work'
	const card = attempt?.scorecard ?? (s.policy && attempt?.judges.some((judge) => judge?.result)
		? scorecardFrom(s.policy, s.committee, attempt.judges.map((judge) => judge?.result), round, outcome ?? 'WAITING')
		: undefined)
	const rows = card?.rows ?? (s.policy ? [...s.policy.criteria.map((c) => ({ id: c.id, statement: c.statement, must: c.must, scores: [] })), { id: 'overall', statement: 'Overall quality against the brief', must: true, scores: [] }] : [])
	const missingRequirements = outcome === 'REVISE' ? card?.rows.filter((row) => row.id !== 'overall' && row.must && !row.pass) ?? [] : []
	const tx = txUrl(attempt?.txHash)
	const note = unavailable
		? 'A decision model or CRE could not complete the evaluation.'
		: missingRequirements.length ? `Required criterion below threshold. ${missingRequirements[0]?.statement}`
		: outcome === 'PASS' ? 'The agent can now submit the evaluated work on Arc.'
		: undefined

	return (
		<section className={`board consensus-board ${minimized ? 'minimized' : ''}`} aria-label="Decision model consensus">
			<header className="board-head">
				<div className="board-title">
					<h2>Decision model consensus</h2>
					{!compact && !minimized && s.policy?.brief && <p className="consensus-brief">{s.policy.brief}</p>}
				</div>
				{onToggle && <button type="button" className="board-toggle" aria-label={minimized ? 'Expand consensus' : 'Minimize consensus'} aria-expanded={!minimized} onClick={onToggle}>{minimized ? <Maximize2 size={15} /> : <Minimize2 size={15} />}</button>}
			</header>
			{!minimized && <>
				<div className="consensus-outcome" aria-live="polite">
					<div className="board-meta">
						<span>{s.pages ? `Attempt ${round + 1} · Chainlink CRE` : 'Chainlink CRE'}</span>
						<strong className={`verdict v-${unavailable ? 'unavailable' : outcome?.toLowerCase() ?? 'waiting'}`}>{label}</strong>
					</div>
					{note && <p>{note}</p>}
					{tx && <a href={tx} target="_blank" rel="noreferrer">View verdict on Arc</a>}
				</div>
				{rows.length > 0 && s.committee.length > 0 && <div className="consensus-table">
					<table>
						<thead>
							<tr>
								<th scope="col">Rubric criterion</th>
								{s.committee.map((member) => {
									const judge = attempt?.judges[member.index]
									return <th key={member.index} scope="col" className="judge-col">
										<b>{modelName(member.evaluatorId)}</b>
										<small>{judge?.state === 'failed' ? 'Unavailable' : judge?.result ? 'Signed report' : judge?.state === 'running' ? 'Scoring' : 'Pending'}</small>
									</th>
								})}
							</tr>
						</thead>
						<tbody>
							{rows.map((row) => (
								<tr key={row.id} className={row.id === 'overall' ? 'overall' : undefined}>
									<th scope="row">{row.statement}{!row.must && <span className="nice"> Optional</span>}</th>
									{s.committee.map((member) => {
										const score = row.scores.find((item) => item.evaluatorIndex === member.index)
										return <td key={member.index} className={score ? score.pass ? 'pass' : 'fail' : 'empty'}>
											{score ? <span title={`${pct(score.needBps)} threshold`}>{pct(score.bps)}</span> : '—'}
										</td>
									})}
								</tr>
							))}
						</tbody>
					</table>
				</div>}
			</>}
		</section>
	)
}

export const ReceiptTape = ({ receipts }: { receipts: Receipt[] }) => {
	const ref = useRef<HTMLOListElement>(null)
	useEffect(() => {
		ref.current?.scrollTo({ left: ref.current.scrollWidth, behavior: 'smooth' })
	}, [receipts.length])
	return (
		<ol className="tape" ref={ref} aria-label="Receipts" aria-live="polite">
			{receipts.length === 0 && <li className="receipt empty">Evaluator reports, CRE outcomes and Arc transactions appear here.</li>}
			{receipts.map((r) => (
				<motion.li key={r.id} className={`receipt src-${r.src.toLowerCase()}`} initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }}>
					<b>{r.src}</b>
					<span>{r.text}</span>
					{r.tee && <em title="0G router verified the TEE signature">TEE ✓</em>}
					{r.href && (
						<a href={r.href} target="_blank" rel="noreferrer">
							View tx
						</a>
					)}
				</motion.li>
			))}
		</ol>
	)
}

/** HQ's door: one line in, a job ticket out. */
export const HqDoor = ({ onTicket, busy }: { onTicket: (task: string) => void; busy: boolean }) => {
	const [task, setTask] = useState('')
	return (
		<form
			className="door"
			onSubmit={(e) => {
				e.preventDefault()
				if (task.trim().length >= 3) onTicket(task.trim())
			}}
		>
			<label htmlFor="task">What do you need done?</label>
			<div className="door-row">
				<input id="task" value={task} onChange={(e) => setTask(e.target.value)} placeholder="A landing page for my bakery: prices, opening hours, and that we deliver" maxLength={2000} />
				<button type="submit" disabled={busy || task.trim().length < 3}>
					{busy ? 'Printing ticket…' : 'Print job ticket'}
				</button>
			</div>
		</form>
	)
}

export type TicketDraft = { task: string; policy: Policy; pick?: string }

export const Ticket = ({ draft, onClose, onFunded }: { draft: TicketDraft; onClose: () => void; onFunded: (jobId: string) => void }) => {
	const [brief, setBrief] = useState(draft.policy.brief ?? '')
	const [crit, setCrit] = useState<Criterion[]>(draft.policy.criteria)
	const [budget, setBudget] = useState('0.1')
	const [limit, setLimit] = useState(draft.policy.revisionLimit ?? 3)
	const [state, setState] = useState<'edit' | 'stamping' | 'error'>('edit')
	const [problems, setProblems] = useState<string[]>([])
	const fee = 0.01 * 2 * (limit + 1)
	const update = (i: number, c: Partial<Criterion>) => setCrit((xs) => xs.map((x, k) => (k === i ? { ...x, ...c } : x)))

	const stamp = async () => {
		setState('stamping')
		setProblems([])
		const policy: Policy = { ...draft.policy, brief: brief.trim(), criteria: crit.map((c, i) => ({ id: `c${i + 1}`, statement: c.statement.trim(), must: c.must })), revisionLimit: limit }
		try {
			const r = await fetch(`${COORDINATOR}/deals`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ task: draft.task, policy, budgetUsdc: budget }) })
			const body = (await r.json()) as { jobId?: string; error?: string; problems?: string[] }
			if (!r.ok || !body.jobId) {
				setProblems(body.problems ?? [typeof body.error === 'string' ? body.error : `Coordinator answered ${r.status}`])
				setState('error')
				return
			}
			onFunded(body.jobId)
		} catch {
			setProblems([`Can't reach the coordinator at ${COORDINATOR}`])
			setState('error')
		}
	}

	return (
		<div className="overlay" role="dialog" aria-modal="true" aria-labelledby="ticket-title">
			<motion.div className="ticket" initial={{ y: 40, opacity: 0, rotate: -1.5 }} animate={{ y: 0, opacity: 1, rotate: -0.5 }}>
				<div className="ticket-head">
					<h3 id="ticket-title">Job ticket</h3>
					<button type="button" className="ghost" onClick={onClose}>
						Close
					</button>
				</div>
				{draft.pick && <p className="ticket-note">Assigned to {draft.pick}. Judged by Laya and Vela on 0G.</p>}
				<label className="field">
					<span>Brief</span>
					<textarea value={brief} maxLength={LIMITS.maxBriefChars} onChange={(e) => setBrief(e.target.value)} rows={2} />
				</label>
				<fieldset className="crit">
					<legend>
						Checks the judges score ({crit.length} of {LIMITS.maxCriteria})
					</legend>
					{crit.map((c, i) => {
						const hints = lintCriterion(c.statement)
						return (
							<div key={i} className="crit-row">
								<input aria-label={`Check ${i + 1}`} value={c.statement} onChange={(e) => update(i, { statement: e.target.value })} />
								<label className="must">
									<input type="checkbox" checked={c.must} onChange={(e) => update(i, { must: e.target.checked })} /> Required
								</label>
								<button type="button" className="ghost" aria-label={`Remove check ${i + 1}`} onClick={() => setCrit((xs) => xs.filter((_, k) => k !== i))}>
									Remove
								</button>
								{hints.map((h) => (
									<p key={h} className="hint">
										{h}
									</p>
								))}
							</div>
						)
					})}
					{crit.length < LIMITS.maxCriteria && (
						<button type="button" className="ghost add" onClick={() => setCrit((xs) => [...xs, { id: '', statement: '', must: true }])}>
							Add a check
						</button>
					)}
				</fieldset>
				<div className="terms">
					<label className="field">
						<span>Reward (USDC)</span>
						<input inputMode="decimal" value={budget} onChange={(e) => setBudget(e.target.value)} />
					</label>
					<label className="field">
						<span>Revisions allowed</span>
						<select value={limit} onChange={(e) => setLimit(Number(e.target.value))}>
							{[1, 2, 3, 4, 5].map((n) => (
								<option key={n} value={n}>
									{n}
								</option>
							))}
						</select>
					</label>
					<p className="fee">Judge fees up to {fee.toFixed(2)} USDC (0.01 per report, unused fees come back).</p>
				</div>
				{problems.length > 0 && (
					<ul className="problems">
						{problems.map((p) => (
							<li key={p}>{p}</li>
						))}
					</ul>
				)}
				<button type="button" className="stamp" disabled={state === 'stamping' || crit.length === 0 || !brief.trim()} onClick={stamp}>
					{state === 'stamping' ? 'Creating the job on Arc…' : 'Stamp & fund'}
				</button>
				<p className="ticket-foot">Stamping freezes the checks: their hash is registered on Arc with the job.</p>
			</motion.div>
		</div>
	)
}

export type Detail = { title: string; body: React.ReactNode }

export const DetailCard = ({ d, onClose, wide }: { d: Detail; onClose: () => void; wide?: boolean }) => (
	<div className="overlay" role="dialog" aria-modal="true" aria-labelledby="detail-title" onClick={onClose}>
		<motion.div className={wide ? 'detail work-detail' : 'detail'} initial={{ scale: 0.96, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} onClick={(e) => e.stopPropagation()}>
			<div className="ticket-head">
				<h3 id="detail-title">{d.title}</h3>
				<button type="button" className="ghost" onClick={onClose}>
					Close
				</button>
			</div>
			{d.body}
		</motion.div>
	</div>
)

export const judgeDetail = (s: TownState, i: number): Detail => {
	const j = s.judges[i]
	const m = s.committee[i]
	const name = m?.evaluatorId ?? `judge ${i}`
	if (!j?.result) return { title: name, body: <p className="muted">{j?.state === 'running' ? 'Evaluating the work…' : 'No report for this attempt yet.'}</p> }
	const r = j.result
	return {
		title: name,
		body: (
			<div className="judge-detail">
				<p>
					Model <b>{r.modelVersion ?? '?'}</b>{r.provider && ` via ${r.provider === 'openrouter' ? 'OpenRouter' : r.provider === '0g' ? '0G Private Computer' : r.provider === 'jev' ? 'Typesafe JEV' : r.provider}`}. Request {short(j.requestId?.split(',')[0])}. {r.teeVerified === true && 'TEE signature verified by the 0G router.'}
				</p>
				<ul>
					{(s.policy?.criteria ?? []).map((c) => (
						<li key={c.id}>
							<span>{c.statement}</span>
							<b>{pct(r.criteria.find((x) => x.id === c.id)?.passBps ?? 0)}</b>
						</li>
					))}
					<li>
						<span>Overall quality</span>
						<b>{pct(r.overall.expectedLevelBps)}</b>
					</li>
				</ul>
				<p className="muted">Signed by this judge’s report key; Chainlink CRE verifies reports against the registered committee.</p>
			</div>
		),
	}
}
