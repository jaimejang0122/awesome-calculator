const Calculator = require('../index');

describe('Calculator', () => {
  let calculator;

  beforeEach(() => {
    calculator = new Calculator();
  });

  test('adds two numbers', () => {
    expect(calculator.add(2, 3)).toBe(5);
  });

  test('subtracts two numbers', () => {
    expect(calculator.subtract(5, 3)).toBe(2);
  });

  test('multiplies two numbers', () => {
    expect(calculator.multiply(4, 3)).toBe(12);
  });

  test('divides two numbers', () => {
    expect(calculator.divide(10, 2)).toBe(5);
  });

  test('raises a number to a power', () => {
    expect(calculator.power(2, 3)).toBe(8);
  });

  test('throws when dividing by zero', () => {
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