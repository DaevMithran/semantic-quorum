import { expect, test } from 'bun:test'
import { loadConfig } from '../src/config.ts'

const base = {
	EVALUATOR_ID: 'vela-1', EVALUATOR_PROFILE: '0g-vela-teeml-v1', EVALUATOR_REPORT_KEY: `0x${'11'.repeat(32)}`,
	OG_API_KEY: 'og', OG_MODEL: 'vela-2.0-9b', JEV_API_KEY: 'jev',
	REPORT_BOARD_URL: 'http://localhost:8787', CHAIN_ID: '5042002', SQ_CONTROLLER_ADDRESS: `0x${'00'.repeat(19)}01`,
}

test('DECISIONS_PROVIDER switches endpoint, key, model and 0G-only TEE flags', () => {
	const og = loadConfig({ ...base, DECISIONS_PROVIDER: '0g' })
	expect([og.baseUrl, og.path, og.apiKey, og.modelId]).toEqual(['https://router-api.0g.ai', '/v1/decisions', 'og', 'vela-2.0-9b'])
	expect(og.extraHeaders).toEqual({ 'X-0G-Provider-Trust-Mode': 'private' })
	expect(og.extraBody).toEqual({ verify_tee: true })
	const jev = loadConfig({ ...base, DECISIONS_PROVIDER: 'jev' })
	expect([jev.baseUrl, jev.path, jev.apiKey, jev.modelId]).toEqual(['https://api.typesafe.ai', '/v1/systemone', 'jev', 'jev-1.14.0'])
	expect(jev.extraHeaders).toEqual({})
	expect(jev.extraBody).toEqual({})
})

test('OpenRouter uses the Decisions endpoint without 0G attestation flags', () => {
	const env = { ...base, DECISIONS_PROVIDER: 'openrouter', OPENROUTER_API_KEY: 'test-router' }
	const router = loadConfig(env)
	expect([router.baseUrl, router.path, router.apiKey, router.modelId]).toEqual(['https://openrouter.ai', '/api/alpha/decisions', 'test-router', 'antdigital/lingdt-decision-fast-1.0:free'])
	expect(router.extraHeaders).toEqual({})
	expect(router.extraBody).toEqual({})
	expect(() => loadConfig({ ...env, REQUIRE_TEE: 'true' })).toThrow('REQUIRE_TEE=false')
	expect(loadConfig({ ...env, OPENROUTER_API_KEY: '  test-router  ', DECISIONS_API_KEY: 'stale' }).apiKey).toBe('test-router')
	expect(loadConfig({ ...env, OPENROUTER_API_KEY: ' ', DECISIONS_API_KEY: 'legacy' }).apiKey).toBe('legacy')
	expect(() => loadConfig({ ...env, OPENROUTER_API_KEY: ' ', DECISIONS_API_KEY: ' ' })).toThrow('OPENROUTER_API_KEY')
})
