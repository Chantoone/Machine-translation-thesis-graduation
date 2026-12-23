import test from 'node:test'
import assert from 'node:assert/strict'
import { translateError } from './ErrorMessage.js'

test('a stored AI error follows the current interface language', () => {
  const error = 'Trợ lý AI tạm thời không trả lời được.'
  assert.equal(translateError(error, 'EN'), 'The AI assistant is temporarily unavailable.')
  assert.equal(translateError(error, 'VI'), error)
})

test('English API and client errors use Vietnamese when selected', () => {
  assert.equal(translateError('Invalid email or password.', 'VI'), 'Email hoặc mật khẩu không đúng.')
  assert.equal(translateError('Cannot save note.', 'VI'), 'Không thể lưu ghi chú.')
  assert.equal(translateError('Cannot save note.', 'EN'), 'Cannot save note.')
})

test('retranslation errors keep the original failure details', () => {
  const error = 'Dịch lại thất bại. Đã giữ bản dịch cũ. Dịch vụ dịch báo lỗi HTTP 429.'
  assert.equal(translateError(error, 'EN'), 'Retranslation failed. The previous translation was kept. The translation service returned HTTP 429.')
  assert.equal(translateError(error, 'VI'), error)
  assert.equal(translateError('Không kết nối được dịch vụ dịch (APITimeoutError).', 'EN'),
    'Could not connect to the translation service (APITimeoutError).')
})

test('validation errors have a readable fallback and unknown text is preserved', () => {
  assert.equal(translateError('[object Object]', 'VI'), 'Dữ liệu không hợp lệ. Hãy kiểm tra lại thông tin.')
  assert.equal(translateError('Custom error 42', 'EN'), 'Custom error 42')
})
