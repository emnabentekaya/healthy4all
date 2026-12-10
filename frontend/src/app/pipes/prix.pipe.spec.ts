import { PrixPipe } from './prix.pipe';

/** A pipe is a plain class: no TestBed needed. */
describe('PrixPipe', () => {
  const pipe = new PrixPipe();

  it('écrit les prix en dinars avec 3 décimales (millimes) et une virgule', () => {
    expect(pipe.transform(12.5)).toBe('12,500 DT');
    expect(pipe.transform(0)).toBe('0,000 DT');
    expect(pipe.transform(255.5)).toBe('255,500 DT');
  });

  it('n’affiche rien pour une valeur absente', () => {
    expect(pipe.transform(null)).toBe('');
    expect(pipe.transform(undefined)).toBe('');
    expect(pipe.transform(Number.NaN)).toBe('');
  });
});
