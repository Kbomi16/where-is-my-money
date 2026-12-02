import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { isWithdrawnAccount } from './accountStatus.ts'

describe('isWithdrawnAccount', () => {
  it('탈퇴 상태만 막는다', () => {
    assert.equal(isWithdrawnAccount({ status: 'withdrawn' }), true)
    assert.equal(isWithdrawnAccount({ status: 'user' }), false)
    assert.equal(isWithdrawnAccount({}), false)
    assert.equal(isWithdrawnAccount(null), false)
  })
})
