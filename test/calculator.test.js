const Calculator = require('../index');

describe('계산기', () => {
  let calculator;

  beforeEach(() => {
    calculator = new Calculator();
  });

  test('두 수를 더한다', () => {
    expect(calculator.add(2, 3)).toBe(5);
  });

  test('두 수를 뺀다', () => {
    expect(calculator.subtract(5, 3)).toBe(2);
  });

  test('두 수를 곱한다', () => {
    expect(calculator.multiply(4, 3)).toBe(12);
  });

  test('두 수를 나눈다', () => {
    expect(calculator.divide(10, 2)).toBe(5);
  });

  test('거듭제곱을 계산한다', () => {
    expect(calculator.power(2, 3)).toBe(8);
  });

  test('0으로 나누면 오류를 발생시킨다', () => {
    expect(() => calculator.divide(10, 0)).toThrow('Division by zero');
  });

  test.each([
    ['add', '2', 3],
    ['subtract', 2, null],
    ['multiply', undefined, 3],
    ['divide', 2, '3'],
  ])('%s throws when either operand is not a number', (operation, a, b) => {
    expect(() => calculator[operation](a, b)).toThrow(TypeError);
  });
});