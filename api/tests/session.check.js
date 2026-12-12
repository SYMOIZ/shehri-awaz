// Run with: node --test api/tests/
import test from 'node:test';
import assert from 'node:assert/strict';

test('a login is accepted by every instance of the same Vercel deployment', async () => {
  const saved = { ...process.env };
  delete process.env.AUTH_SECRET;
  delete process.env.KV_REST_API_TOKEN;
  delete process.env.UPSTASH_REDIS_REST_TOKEN;
  process.env.VERCEL = '1';
  process.env.VERCEL_DEPLOYMENT_ID = 'dpl_one';
  try {
    // two module copies stand in for two serverless instances
    const a = await import('../_lib/auth.js?instance=a');
    const b = await import('../_lib/auth.js?instance=b');
    const token = a.signToken({ uid: 'u_emp_kamran' });
    assert.equal(b.verifyToken(token)?.uid, 'u_emp_kamran');
    process.env.VERCEL_DEPLOYMENT_ID = 'dpl_two';
    assert.equal(b.verifyToken(token), null);
  } finally {
    process.env = saved;
  }
});
