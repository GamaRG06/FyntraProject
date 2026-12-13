import { toCents } from './money';
describe('money input', () => {
  it('converts decimal input exactly', () => {
    expect(toCents('125.50')).toBe(12550);
    expect(toCents(10.29)).toBe(1029);
    expect(toCents('0.01')).toBe(1);
  });
  it('rejects excess decimals, invalid and nonpositive values', () => {
    for (const value of [null, '', '1.001', '0', '-1', 'NaN', Infinity, '1000000000'])
      expect(toCents(value)).toBeNull();
  });
});
