import assert from 'node:assert/strict'
import {
  assertExtraTransferRequestPayload,
  extraTransferOutsideTripWarning,
  FROM_EQUALS_TO_ERROR,
  FLIGHT_REQUIRED_ERROR
} from '../shared/extra-transfer-request-validation.mjs'

const future = '2099-06-15'

{
  const r = assertExtraTransferRequestPayload({
    transferDate: future,
    pickupHour: 9,
    pickupMinute: 15,
    passengers: 4,
    fromKind: 'hotel',
    fromLabel: 'Hotel Angela',
    toKind: 'airport',
    toLabel: 'Málaga Airport (AGP)',
    flightNumber: 'FR7044'
  })
  assert.equal(r.ok, true)
}

{
  const r = assertExtraTransferRequestPayload({
    transferDate: future,
    pickupHour: 9,
    pickupMinute: 0,
    passengers: 2,
    fromKind: 'hotel',
    fromLabel: 'Same place',
    toKind: 'hotel',
    toLabel: 'Same place'
  })
  assert.equal(r.ok, false)
  assert.equal(r.message, FROM_EQUALS_TO_ERROR)
}

{
  const r = assertExtraTransferRequestPayload({
    transferDate: future,
    pickupHour: 9,
    pickupMinute: 0,
    passengers: 2,
    fromKind: 'airport',
    fromLabel: 'Málaga Airport (AGP)',
    toKind: 'hotel',
    toLabel: 'Hotel Angela'
  })
  assert.equal(r.ok, false)
  assert.equal(r.message, FLIGHT_REQUIRED_ERROR)
}

{
  const r = assertExtraTransferRequestPayload({
    transferDate: '2020-01-01',
    pickupHour: 9,
    pickupMinute: 0,
    passengers: 2,
    fromKind: 'hotel',
    fromLabel: 'A',
    toKind: 'airport',
    toLabel: 'AGP',
    flightNumber: 'EI1'
  })
  assert.equal(r.ok, false)
  assert.equal(r.code, 'PAST_TRAVEL_DATE')
}

{
  const w = extraTransferOutsideTripWarning(future, '2099-06-01', '2099-06-10')
  assert.ok(w)
}

console.log('verify-extra-transfer-request-validation: ok')
