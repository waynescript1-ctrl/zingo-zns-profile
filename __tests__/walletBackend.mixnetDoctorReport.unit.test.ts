import {
  failureCause,
} from '@app/walletBackend/transforms/mixnetDoctorReport';

describe('the Mixnet Doctor failure causes', () => {
  it('Tests that each failure reason prints its own cause line', () => {
    expect(
      failureCause({ reason: 'malformedPayload', payload: '{oops' }),
    ).toBe('malformed payload: {oops');
    expect(
      failureCause({ reason: 'unrecognizedIndicator', claimed: 'Flying' }),
    ).toBe('unrecognized indicator: Flying');
  });
});
